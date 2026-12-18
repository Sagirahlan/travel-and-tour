<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\Payment;
use App\Models\Setting;
use App\Models\User;
use App\Support\Money;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class PaymentService
{
    public function __construct(
        private readonly TagService $tagService,
        private readonly AuditLogger $auditLogger,
        private readonly StaffNotifier $notifier,
    ) {}

    public function record(Booking $booking, array $data, ?User $actor = null): Payment
    {
        $payment = DB::transaction(function () use ($booking, $data, $actor) {
            $booking = $this->lockBooking($booking);

            if (in_array($booking->status, ['cancelled', 'refunded'], true)) {
                throw ValidationException::withMessages([
                    'booking' => ['Payments cannot be recorded for a cancelled or refunded booking.'],
                ]);
            }

            $amount = Money::round($data['amount'] ?? 0);

            if ($amount < 1) {
                throw ValidationException::withMessages([
                    'amount' => ['The payment amount must be at least ₦1.00.'],
                ]);
            }

            $total = Money::round($booking->total_amount);
            $paid = Money::round($booking->amount_paid);
            $balance = Money::round(max(0, $total - $paid));
            $hasPayments = $booking->payments()
                ->whereIn('type', ['deposit', 'instalment'])
                ->exists();

            $depositPercent = Setting::depositPercent();
            $minimumDeposit = Money::round($total * $depositPercent / 100);

            if (! $hasPayments && $amount + 0.0001 < $minimumDeposit) {
                throw $this->minimumDepositException($minimumDeposit, $depositPercent);
            }

            if ($amount > $balance + 0.0001) {
                throw ValidationException::withMessages([
                    'amount' => ['The amount exceeds the outstanding balance of '.Money::naira($balance).'.'],
                ]);
            }

            $paidAt = $this->resolvePaidAt($data['paid_at'] ?? null);
            $type = $hasPayments ? 'instalment' : 'deposit';
            $tagNumber = $booking->tag_number;

            if (! $hasPayments) {
                $tagNumber ??= $this->tagService->generate($booking->packageType, $paidAt);
            }

            $payment = Payment::create([
                'booking_id' => $booking->id,
                'client_id' => $booking->client_id,
                'staff_id' => $actor?->id,
                'type' => $type,
                'amount' => $amount,
                'method' => $data['method'],
                'reference' => $data['reference'] ?? null,
                'paid_at' => $paidAt,
                'notes' => $data['notes'] ?? null,
            ]);

            $this->assignReceiptNumber($payment, $paidAt);

            $newPaid = Money::round(min($total, $paid + $amount));
            $status = $newPaid + 0.0001 >= $total ? 'paid' : 'active';

            $booking->forceFill([
                'amount_paid' => $newPaid,
                'status' => $status,
                'tag_number' => $tagNumber,
                'tag_issued_at' => $booking->tag_issued_at ?? ($tagNumber ? $paidAt : null),
            ])->save();

            $label = $type === 'deposit' ? 'Deposit' : 'Instalment';
            $this->auditLogger->log(
                'payment.recorded',
                $label.' of '.Money::naira($amount).' recorded for '.($tagNumber ?? $booking->reference),
                $payment,
                [
                    'amount' => $amount,
                    'type' => $type,
                    'booking_id' => $booking->id,
                    'tag' => $tagNumber,
                    'receipt_number' => $payment->receipt_number,
                ],
                $actor,
            );

            return $payment->fresh(['client', 'booking.packageType', 'staff']);
        });

        $this->notifier->announce(
            'Payment received',
            Money::naira($payment->amount).' recorded for '.($booking->tag_number ?? $booking->reference).' – '.$payment->client?->name,
            'payment',
            ['booking_id' => $booking->id, 'payment_id' => $payment->id, 'amount' => $payment->amount],
            $actor,
        );

        return $payment;
    }

    public function refund(Booking $booking, array $data, ?User $actor = null): Payment
    {
        $payment = DB::transaction(function () use ($booking, $data, $actor) {
            $booking = $this->lockBooking($booking);
            $amount = Money::round($data['amount'] ?? 0);
            $paid = Money::round($booking->amount_paid);

            if ($amount < 1) {
                throw ValidationException::withMessages([
                    'amount' => ['The refund amount must be at least ₦1.00.'],
                ]);
            }

            if ($amount > $paid + 0.0001) {
                throw ValidationException::withMessages([
                    'amount' => ['The refund amount exceeds the amount paid of '.Money::naira($paid).'.'],
                ]);
            }

            $payment = $this->createRefundPayment($booking, $amount, $data, $actor);

            $newPaid = Money::round($paid - $amount);
            $status = $booking->status;

            if ($status !== 'cancelled') {
                $status = $newPaid <= 0.0001 ? 'refunded' : ($status === 'paid' ? 'active' : $status);
            }

            $booking->forceFill([
                'amount_paid' => $newPaid,
                'refunded_amount' => Money::round((float) $booking->refunded_amount + $amount),
                'status' => $status,
            ])->save();

            $this->auditLogger->log(
                'payment.refunded',
                'Refund of '.Money::naira($amount).' recorded for '.($booking->tag_number ?? $booking->reference),
                $payment,
                [
                    'amount' => $amount,
                    'booking_id' => $booking->id,
                    'tag' => $booking->tag_number,
                    'receipt_number' => $payment->receipt_number,
                    'reason' => $data['reason'] ?? $data['notes'] ?? null,
                ],
                $actor,
            );

            return $payment->fresh(['client', 'booking.packageType', 'staff']);
        });

        $this->notifier->announce(
            'Refund recorded',
            Money::naira($payment->amount).' refunded on '.($booking->tag_number ?? $booking->reference).' – '.$payment->client?->name,
            'payment',
            ['booking_id' => $booking->id, 'payment_id' => $payment->id, 'amount' => $payment->amount],
            $actor,
        );

        return $payment;
    }

    public function cancel(Booking $booking, array $data, ?User $actor = null): Booking
    {
        $bookingResult = DB::transaction(function () use ($booking, $data, $actor) {
            $booking = $this->lockBooking($booking);

            if (in_array($booking->status, ['cancelled', 'refunded'], true)) {
                throw ValidationException::withMessages([
                    'booking' => ['This booking is already cancelled or refunded.'],
                ]);
            }

            $refundAmount = Money::round($data['refund_amount'] ?? 0);
            $paid = Money::round($booking->amount_paid);

            if ($refundAmount > 0) {
                if ($refundAmount > $paid + 0.0001) {
                    throw ValidationException::withMessages([
                        'refund_amount' => ['The refund amount exceeds the amount paid of '.Money::naira($paid).'.'],
                    ]);
                }

                $payment = $this->createRefundPayment($booking, $refundAmount, [
                    'method' => $data['method'] ?? 'transfer',
                    'reference' => $data['reference'] ?? null,
                    'reason' => $data['reason'] ?? null,
                    'paid_at' => $data['paid_at'] ?? null,
                ], $actor);

                $paid = Money::round($paid - $refundAmount);

                $booking->forceFill([
                    'amount_paid' => $paid,
                    'refunded_amount' => Money::round((float) $booking->refunded_amount + $refundAmount),
                ]);

                $this->auditLogger->log(
                    'payment.refunded',
                    'Refund of '.Money::naira($refundAmount).' recorded for '.($booking->tag_number ?? $booking->reference),
                    $payment,
                    [
                        'amount' => $refundAmount,
                        'booking_id' => $booking->id,
                        'tag' => $booking->tag_number,
                        'receipt_number' => $payment->receipt_number,
                        'reason' => $data['reason'] ?? null,
                    ],
                    $actor,
                );
            }

            $booking->forceFill([
                'status' => 'cancelled',
                'cancellation_reason' => $data['reason'] ?? null,
                'cancelled_at' => CarbonImmutable::now(),
            ])->save();

            $this->auditLogger->log(
                'booking.cancelled',
                'Booking '.($booking->tag_number ?? $booking->reference).' cancelled'.(isset($data['reason']) ? ': '.$data['reason'] : ''),
                $booking,
                [
                    'booking_id' => $booking->id,
                    'reason' => $data['reason'] ?? null,
                    'refund_amount' => $refundAmount,
                ],
                $actor,
            );

            $cancelled = $booking->fresh([
                'client.staff',
                'packageType',
                'staff',
                'payments' => fn ($query) => $query->latest('paid_at')->latest('id'),
                'documents.uploader',
                'reminders.creator',
                'travelUpdates.updater',
            ]);

            $this->notifier->announce(
                'Booking cancelled',
                'Booking '.($cancelled->tag_number ?? $cancelled->reference).' for '.$cancelled->client?->name.' was cancelled.',
                'booking',
                ['booking_id' => $booking->id],
                $actor,
            );

            return $cancelled;
        });

        return $bookingResult;
    }

    private function createRefundPayment(Booking $booking, float $amount, array $data, ?User $actor): Payment
    {
        $paidAt = $this->resolvePaidAt($data['paid_at'] ?? null);

        $payment = Payment::create([
            'booking_id' => $booking->id,
            'client_id' => $booking->client_id,
            'staff_id' => $actor?->id,
            'type' => 'refund',
            'amount' => $amount,
            'method' => $data['method'] ?? 'transfer',
            'reference' => $data['reference'] ?? null,
            'paid_at' => $paidAt,
            'notes' => $data['reason'] ?? $data['notes'] ?? null,
        ]);

        $this->assignReceiptNumber($payment, $paidAt);

        return $payment;
    }

    private function assignReceiptNumber(Payment $payment, CarbonInterface $paidAt): void
    {
        $payment->receipt_number = sprintf('RCP-%s-%06d', $paidAt->format('y'), $payment->id);
        $payment->save();

        $payment->timestamps = false;
        $payment->forceFill([
            'created_at' => $paidAt,
            'updated_at' => $paidAt,
        ])->save();
    }

    private function lockBooking(Booking $booking): Booking
    {
        return Booking::query()
            ->whereKey($booking->getKey())
            ->lockForUpdate()
            ->firstOrFail();
    }

    private function resolvePaidAt(mixed $paidAt): CarbonImmutable
    {
        return $paidAt === null
            ? CarbonImmutable::now()
            : CarbonImmutable::parse($paidAt);
    }

    private function minimumDepositException(float $minimumDeposit, int $depositPercent): ValidationException
    {
        $message = 'The minimum deposit is '.Money::naira($minimumDeposit).' ('.$depositPercent.'%).';

        $exception = ValidationException::withMessages([
            'amount' => [$message],
        ]);

        $exception->response = response()->json([
            'message' => $message,
            'errors' => [
                'amount' => [$message],
            ],
            'minimum_deposit' => $minimumDeposit,
        ], 422);

        return $exception;
    }
}
