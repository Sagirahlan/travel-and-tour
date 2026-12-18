<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\PaymentResource;
use App\Models\Payment;
use App\Models\Setting;
use App\Support\Money;
use App\Support\Phone;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class PaymentController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $query = Payment::query()
            ->with(['client', 'booking', 'staff'])
            ->latest('paid_at')
            ->latest('id');

        if ($bookingId = $request->query('booking_id')) {
            $query->where('booking_id', $bookingId);
        }

        if ($type = $request->query('type')) {
            $query->where('type', $type);
        }

        if ($method = $request->query('method')) {
            $query->where('method', $method);
        }

        if ($from = $request->query('from')) {
            $query->where('paid_at', '>=', CarbonImmutable::parse($from)->startOfDay());
        }

        if ($to = $request->query('to')) {
            $query->where('paid_at', '<=', CarbonImmutable::parse($to)->endOfDay());
        }

        return PaymentResource::collection(
            $query->paginate(15)->withQueryString()
        );
    }

    public function receipt(Payment $payment): JsonResponse
    {
        $payment->load(['client', 'booking.packageType', 'staff']);

        $booking = $payment->booking;
        $client = $payment->client;
        $settings = Setting::values();
        $depositPercent = (int) $settings['deposit_percent'];
        $total = Money::round($booking->total_amount);
        $paid = Money::round($booking->amount_paid);
        $balance = Money::round(max(0, $total - $paid));
        $tag = $booking->tag_number;

        $shareText = sprintf(
            'Steadfast Tech receipt %s for %s - %s%s. Amount %s. Balance %s. Thank you.',
            $payment->receipt_number,
            $client->name,
            $booking->packageType?->name ?? 'travel package',
            $tag ? ' ('.$tag.')' : '',
            Money::naira($payment->amount),
            Money::naira($balance),
        );

        return response()->json([
            'data' => [
                'receipt_number' => $payment->receipt_number,
                'issued_at' => $payment->paid_at?->toISOString(),
                'company' => [
                    'name' => $settings['company_name'],
                    'address' => $settings['company_address'],
                    'phone' => $settings['company_phone'],
                    'email' => $settings['company_email'],
                    'whatsapp_number' => $settings['whatsapp_number'],
                ],
                'client' => [
                    'id' => $client->id,
                    'name' => $client->name,
                    'phone' => $client->phone,
                ],
                'booking' => [
                    'reference' => $booking->reference,
                    'tag_number' => $tag,
                    'package' => $booking->packageType?->name,
                    'travellers_count' => (int) $booking->travellers_count,
                    'total_amount' => $total,
                ],
                'payment' => new PaymentResource($payment),
                'staff' => $payment->staff ? [
                    'id' => $payment->staff->id,
                    'name' => $payment->staff->name,
                ] : null,
                'summary' => [
                    'total_amount' => $total,
                    'amount_paid' => $paid,
                    'balance' => $balance,
                    'deposit_percent' => $depositPercent,
                ],
                'qr_payload' => implode('|', [
                    'STEADFAST',
                    (string) $payment->receipt_number,
                    (string) ($tag ?? ''),
                    Money::raw($total),
                ]),
                'share_text' => $shareText,
                'whatsapp_url' => Phone::whatsapp($client->phone, $shareText),
            ],
        ]);
    }
}
