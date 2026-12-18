<?php

namespace App\Http\Resources;

use App\Services\QrService;
use App\Support\Money;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ClientResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $bookings = $this->relationLoaded('bookings')
            ? $this->bookings
            : $this->bookings()
                ->get(['id', 'client_id', 'status', 'total_amount', 'amount_paid', 'created_at']);

        $bookingCount = $bookings->count();

        $totalSpent = Money::round($bookings->sum(
            fn ($booking) => (float) $booking->amount_paid
        ));

        $outstanding = Money::round($bookings
            ->reject(fn ($booking) => in_array($booking->status, ['cancelled', 'refunded'], true))
            ->sum(fn ($booking) => max(0, (float) $booking->total_amount - (float) $booking->amount_paid)));

        $latestBooking = $this->relationLoaded('latestBooking')
            ? $this->latestBooking
            : $this->latestBooking()->with(['packageType.airline', 'packageType.hotel', 'airline', 'hotel'])->first();

        return [
            'id' => $this->id,
            'name' => $this->name,
            'phone' => $this->phone,
            'email' => $this->email,
            'nin' => $this->nin,
            'id_type' => $this->id_type,
            'id_number' => $this->id_number,
            'date_of_birth' => $this->date_of_birth?->format('Y-m-d'),
            'gender' => $this->gender,
            'address' => $this->address,
            'next_of_kin' => [
                'name' => $this->next_of_kin_name,
                'phone' => $this->next_of_kin_phone,
                'relationship' => $this->next_of_kin_relationship,
                'address' => $this->next_of_kin_address,
            ],
            'notes' => $this->notes,
            'booking_count' => $bookingCount,
            'total_spent' => $totalSpent,
            'outstanding' => $outstanding,
            'latest_booking' => $latestBooking ? new BookingSummaryResource($latestBooking) : null,
            'staff' => $this->whenLoaded('staff', fn () => $this->staff ? new UserSummaryResource($this->staff) : null),
            'qr_payload' => app(QrService::class)->clientPayload($this->resource),
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
