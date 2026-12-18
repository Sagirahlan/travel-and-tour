<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ClientResource;
use App\Http\Resources\PackageTypeResource;
use App\Http\Resources\PaymentResource;
use App\Models\Booking;
use App\Models\Client;
use App\Models\PackageType;
use App\Models\Payment;
use App\Models\Setting;
use App\Support\Money;
use Illuminate\Http\JsonResponse;

class DashboardController extends Controller
{
    public function __invoke(): JsonResponse
    {
        $bookings = Booking::query()->get();
        $payments = Payment::query()->get();

        $nonRefundPayments = $payments->whereIn('type', ['deposit', 'instalment']);
        $thisMonthStart = now()->startOfMonth();
        $thisMonthEnd = now()->endOfMonth();

        $outstanding = $bookings
            ->reject(fn (Booking $booking) => in_array($booking->status, ['cancelled', 'refunded'], true))
            ->sum(fn (Booking $booking) => max(0, (float) $booking->total_amount - (float) $booking->amount_paid));

        $stats = [
            'clients_count' => Client::query()->count(),
            'clients_this_month' => Client::query()->whereBetween('created_at', [$thisMonthStart, $thisMonthEnd])->count(),
            'bookings_count' => $bookings->count(),
            'active_bookings' => $bookings->where('status', 'active')->count(),
            'deposits_collected' => Money::round($payments->where('type', 'deposit')->sum('amount')),
            'total_collected' => Money::round($nonRefundPayments->sum('amount')),
            'outstanding_balances' => Money::round($outstanding),
            'refunds_total' => Money::round($payments->where('type', 'refund')->sum('amount')),
            'collected_this_month' => Money::round($nonRefundPayments
                ->filter(fn (Payment $payment) => $payment->paid_at !== null
                    && $payment->paid_at->between($thisMonthStart, $thisMonthEnd))
                ->sum('amount')),
            'payments_this_month' => $nonRefundPayments
                ->filter(fn (Payment $payment) => $payment->paid_at !== null
                    && $payment->paid_at->between($thisMonthStart, $thisMonthEnd))
                ->count(),
        ];

        $recentClients = Client::query()
            ->with(['staff', 'latestBooking.packageType.airline', 'latestBooking.packageType.hotel', 'latestBooking.airline', 'latestBooking.hotel', 'bookings:id,client_id,status,total_amount,amount_paid,created_at'])
            ->latest()
            ->take(5)
            ->get();

        $recentPayments = Payment::query()
            ->with(['client', 'booking', 'staff'])
            ->whereIn('type', ['deposit', 'instalment'])
            ->latest('paid_at')
            ->latest('id')
            ->take(5)
            ->get();

        $packageBreakdown = PackageType::query()
            ->with(['airline', 'hotel'])
            ->orderBy('sort_order')
            ->get()
            ->map(function (PackageType $package) use ($bookings) {
                $rows = $bookings
                    ->where('package_type_id', $package->id)
                    ->reject(fn (Booking $booking) => in_array($booking->status, ['cancelled', 'refunded'], true));

                return [
                    'package' => new PackageTypeResource($package),
                    'bookings' => $rows->count(),
                    'travellers' => (int) $rows->sum('travellers_count'),
                    'total' => Money::round($rows->sum('total_amount')),
                    'collected' => Money::round($rows->sum('amount_paid')),
                    'outstanding' => Money::round($rows->sum(
                        fn (Booking $booking) => max(0, (float) $booking->total_amount - (float) $booking->amount_paid)
                    )),
                ];
            })
            ->values();

        $collectionSeries = collect(range(5, 0))
            ->map(function (int $monthsAgo) use ($nonRefundPayments) {
                $month = now()->subMonths($monthsAgo);
                $key = $month->format('Y-m');

                return [
                    'month' => $key,
                    'label' => $month->format('M'),
                    'collected' => Money::round($nonRefundPayments
                        ->filter(fn (Payment $payment) => $payment->paid_at?->format('Y-m') === $key)
                        ->sum('amount')),
                ];
            })
            ->values();

        $settings = Setting::values();

        return response()->json([
            'data' => [
                'stats' => $stats,
                'recent_clients' => ClientResource::collection($recentClients),
                'recent_payments' => PaymentResource::collection($recentPayments),
                'package_breakdown' => $packageBreakdown,
                'collection_series' => $collectionSeries,
                'settings' => [
                    'company_name' => $settings['company_name'],
                    'currency' => $settings['currency'],
                    'deposit_percent' => (int) $settings['deposit_percent'],
                    'whatsapp_number' => $settings['whatsapp_number'],
                ],
            ],
        ]);
    }
}
