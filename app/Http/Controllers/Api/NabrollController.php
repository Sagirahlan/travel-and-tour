<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\NabrollTransaction;
use App\Services\NabrollGateway;
use App\Services\PaymentService;
use App\Support\Money;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use RuntimeException;
use Throwable;

class NabrollController extends Controller
{
    public function __construct(
        private readonly NabrollGateway $gateway,
        private readonly PaymentService $payments,
    ) {}

    /**
     * Initiate a NABRoll transaction for a booking.
     * POST /bookings/{booking}/payments/nabroll
     */
    public function initiate(Request $request, Booking $booking): JsonResponse
    {
        // The amount the desk agent typed is authoritative — NABRoll must be
        // initiated for exactly this amount. Minimum is NGN100 per the gateway.
        $data = $request->validate([
            'amount' => ['required', 'numeric', 'min:100'],
            'response_url' => ['nullable', 'url', 'max:500'],
            'description' => ['nullable', 'string', 'max:200'],
        ], [
            'amount.min' => 'The NABRoll minimum charge is ₦100.',
        ]);

        $total = Money::round($booking->total_amount);
        $balance = Money::round(max(0, $total - $booking->amount_paid));

        if (in_array($booking->status, ['cancelled', 'refunded'], true)) {
            throw ValidationException::withMessages([
                'booking' => ['Payments cannot be initiated for a cancelled or refunded booking.'],
            ]);
        }

        if ($balance <= 0.0001) {
            throw ValidationException::withMessages([
                'booking' => ['This booking is already fully paid.'],
            ]);
        }

        // NABRoll requires a payer email and mobile number on every transaction.
        if (! $booking->client->email || ! $booking->client->phone) {
            throw ValidationException::withMessages([
                'booking' => ['Add an email address and phone number to this client before charging via NABRoll.'],
            ]);
        }

        $amount = Money::round($data['amount']);

        if ($amount > $balance + 0.0001) {
            throw ValidationException::withMessages([
                'amount' => ['The amount exceeds the outstanding balance of '.Money::naira($balance).'.'],
            ]);
        }

        $client = $booking->client;

        $transaction = NabrollTransaction::create([
            'booking_id' => $booking->id,
            'client_id' => $booking->client_id,
            'payer_ref' => 'BK'.$booking->id.'-'.strtoupper(bin2hex(random_bytes(4))),
            'amount' => $amount,
        ]);

        try {
            $response = $this->gateway->initiate(
                payerRefNo: $transaction->payer_ref,
                amount: $amount,
                payerName: $client->name,
                email: $client->email,
                mobile: $client->phone,
                description: $data['description'] ?? 'Steadfast Tech booking payment',
                responseUrl: $data['response_url'] ?? null,
            );
        } catch (RuntimeException $exception) {
            $transaction->forceFill(['status' => NabrollTransaction::STATUS_FAILED])->save();

            return response()->json(['message' => $exception->getMessage()], 502);
        }

        $transaction->forceFill([
            'transaction_ref' => $response['TransactionRef'] ?? null,
            'payment_code' => $response['PaymentCode'] ?? null,
            'payment_url' => $response['PaymentUrl'] ?? null,
            'gateway_response' => $response,
        ])->save();

        return response()->json(['data' => $transaction->fresh()], 201);
    }

    /**
     * Verify a NABRoll transaction and record the payment when successful.
     * POST /payments/nabroll/verify
     */
    public function verify(Request $request): JsonResponse
    {
        $data = $request->validate([
            'transaction_ref' => ['required', 'string', 'max:100'],
        ]);

        $transaction = NabrollTransaction::query()
            ->where('transaction_ref', $data['transaction_ref'])
            ->first();

        if (! $transaction) {
            return response()->json(['message' => 'Unknown NABRoll transaction reference.'], 404);
        }

        $transaction = $this->confirm($transaction, $request->user());

        return response()->json([
            'data' => [
                'transaction' => $transaction,
                'payment' => $transaction->payment?->load('booking.packageType'),
            ],
        ]);
    }

    /**
     * Real-time payment notification from NABRoll.
     * POST /webhooks/nabroll
     */
    public function webhook(Request $request): JsonResponse
    {
        $payload = $request->json()->all();

        $type = $payload['type'] ?? null;
        $transactionRef = $payload['TransactionRef'] ?? $payload['data']['TransactionRef'] ?? null;

        if ($type !== 'transaction.successful' || ! $transactionRef) {
            // Acknowledge anything we do not handle so NABRoll stops retrying.
            return response()->json(['message' => 'Ignored.']);
        }

        $transaction = NabrollTransaction::query()
            ->where('transaction_ref', $transactionRef)
            ->first();

        if (! $transaction) {
            return response()->json(['message' => 'Unknown transaction reference.']);
        }

        $this->confirm($transaction);

        return response()->json(['message' => 'Notification processed.']);
    }

    /**
     * Verify against the NABRoll API (mandatory per spec) and record the
     * payment exactly once.
     */
    private function confirm(NabrollTransaction $transaction, $actor = null): NabrollTransaction
    {
        return DB::transaction(function () use ($transaction, $actor) {
            $transaction = NabrollTransaction::query()
                ->whereKey($transaction->getKey())
                ->lockForUpdate()
                ->firstOrFail();

            if ($transaction->status === NabrollTransaction::STATUS_SUCCESSFUL && $transaction->payment_id) {
                return $transaction->load('payment');
            }

            try {
                $response = $this->gateway->verify(
                    payerRefNo: $transaction->payer_ref,
                    amount: $transaction->amount,
                    transactionRef: (string) $transaction->transaction_ref,
                );
            } catch (Throwable $exception) {
                report($exception);

                throw $exception;
            }

            $transaction->forceFill(['gateway_response' => $response])->save();

            if (strtoupper((string) ($response['status'] ?? '')) !== 'SUCCESSFUL') {
                $transaction->forceFill(['status' => NabrollTransaction::STATUS_FAILED])->save();

                return $transaction;
            }

            $paymentDate = $response['paymentDate'] ?? null;

            try {
                $payment = $this->payments->record($transaction->booking, [
                    'amount' => $transaction->amount,
                    'method' => $this->methodForChannel($response['channel'] ?? null),
                    'reference' => $response['paymentRef'] ?? $transaction->transaction_ref,
                    'paid_at' => $paymentDate,
                    'notes' => 'NABRoll '.$transaction->transaction_ref
                        .(isset($response['channel']) ? ' via '.strtolower((string) $response['channel']) : ''),
                ], $actor);
            } catch (ValidationException $exception) {
                // The customer did pay, but the booking cannot accept it
                // (overpayment, cancelled booking, ...). Keep the gateway
                // record for reconciliation and surface the reason.
                report($exception);

                $transaction->forceFill(['status' => NabrollTransaction::STATUS_FAILED])->save();

                return $transaction;
            }

            $transaction->forceFill([
                'status' => NabrollTransaction::STATUS_SUCCESSFUL,
                'payment_id' => $payment->id,
                'paid_at' => $paymentDate ? CarbonImmutable::parse($paymentDate) : now(),
            ])->save();

            return $transaction->load('payment');
        });
    }

    private function methodForChannel(?string $channel): string
    {
        return match (strtolower((string) $channel)) {
            'card' => 'card',
            'ussd' => 'ussd',
            'pos' => 'pos',
            'cash' => 'cash',
            default => 'transfer',
        };
    }
}
