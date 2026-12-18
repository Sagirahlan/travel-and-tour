<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Client;
use App\Models\PackageType;
use App\Models\Payment;
use App\Models\User;
use App\Support\Money;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class ReportController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date'],
        ]);

        $from = CarbonImmutable::parse($validated['from'] ?? now()->startOfYear()->toDateString())->startOfDay();
        $to = CarbonImmutable::parse($validated['to'] ?? now()->endOfYear()->toDateString())->endOfDay();

        if ($to->lessThan($from)) {
            throw ValidationException::withMessages([
                'to' => ['The end date must be after the start date.'],
            ]);
        }

        $bookings = Booking::query()
            ->whereBetween('created_at', [$from, $to])
            ->with(['packageType', 'payments'])
            ->get();

        $payments = Payment::query()
            ->whereBetween('paid_at', [$from, $to])
            ->get();

        $collectedPayments = $payments->whereIn('type', ['deposit', 'instalment']);

        $summary = [
            'clients' => Client::query()->whereBetween('created_at', [$from, $to])->count(),
            'bookings' => $bookings->count(),
            'travellers' => (int) $bookings->sum('travellers_count'),
            'contracted' => Money::round($bookings->sum('total_amount')),
            'collected' => Money::round($collectedPayments->sum('amount')),
            'deposits' => Money::round($payments->where('type', 'deposit')->sum('amount')),
            'instalments' => Money::round($payments->where('type', 'instalment')->sum('amount')),
            'refunds' => Money::round($payments->where('type', 'refund')->sum('amount')),
            'outstanding' => Money::round($bookings
                ->reject(fn (Booking $booking) => in_array($booking->status, ['cancelled', 'refunded'], true))
                ->sum(fn (Booking $booking) => max(0, (float) $booking->total_amount - (float) $booking->amount_paid))),
        ];

        $byPackage = PackageType::query()
            ->orderBy('sort_order')
            ->get()
            ->map(function (PackageType $package) use ($bookings, $from, $to) {
                $rows = $bookings->where('package_type_id', $package->id);

                if ($rows->isEmpty()) {
                    return null;
                }

                $collected = $rows
                    ->flatMap(fn (Booking $booking) => $booking->payments
                        ->filter(fn (Payment $payment) => $payment->paid_at !== null
                            && $payment->paid_at->between($from, $to)
                            && in_array($payment->type, ['deposit', 'instalment'], true)))
                    ->sum('amount');

                return [
                    'package' => [
                        'id' => $package->id,
                        'code' => $package->code,
                        'name' => $package->name,
                        'accent_color' => $package->accent_color,
                    ],
                    'bookings' => $rows->count(),
                    'travellers' => (int) $rows->sum('travellers_count'),
                    'contracted' => Money::round($rows->sum('total_amount')),
                    'collected' => Money::round($collected),
                    'outstanding' => Money::round($rows
                        ->reject(fn (Booking $booking) => in_array($booking->status, ['cancelled', 'refunded'], true))
                        ->sum(fn (Booking $booking) => max(0, (float) $booking->total_amount - (float) $booking->amount_paid))),
                ];
            })
            ->filter()
            ->values();

        $byStaff = User::query()
            ->whereIn('role', ['admin', 'manager', 'agent', 'accountant'])
            ->orderBy('name')
            ->get()
            ->map(function (User $user) use ($from, $to, $payments) {
                $userPayments = $payments->where('staff_id', $user->id);
                $collectedPayments = $userPayments->whereIn('type', ['deposit', 'instalment']);

                return [
                    'staff' => [
                        'id' => $user->id,
                        'name' => $user->name,
                        'role' => $user->role,
                    ],
                    'clients' => Client::query()
                        ->where('staff_id', $user->id)
                        ->whereBetween('created_at', [$from, $to])
                        ->count(),
                    'bookings' => Booking::query()
                        ->where('staff_id', $user->id)
                        ->whereBetween('created_at', [$from, $to])
                        ->count(),
                    'payments' => $collectedPayments->count(),
                    'collected' => Money::round($collectedPayments->sum('amount')),
                ];
            })
            ->values();

        $monthly = [];
        $cursor = $from->startOfMonth();
        $end = $to->startOfMonth();

        while ($cursor->lessThanOrEqualTo($end)) {
            $key = $cursor->format('Y-m');
            $rows = $payments->filter(fn (Payment $payment) => $payment->paid_at?->format('Y-m') === $key);

            $monthly[] = [
                'month' => $key,
                'label' => $cursor->format('M'),
                'collected' => Money::round($rows->whereIn('type', ['deposit', 'instalment'])->sum('amount')),
                'refunds' => Money::round($rows->where('type', 'refund')->sum('amount')),
            ];

            $cursor = $cursor->addMonth();
        }

        return response()->json([
            'data' => [
                'range' => [
                    'from' => $from->toDateString(),
                    'to' => $to->toDateString(),
                ],
                'summary' => $summary,
                'by_package' => $byPackage,
                'by_staff' => $byStaff,
                'monthly' => $monthly,
            ],
        ]);
    }
}
