<?php

namespace App\Http\Resources;

use App\Services\QrService;
use App\Support\Money;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class BookingSummaryResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'reference' => $this->reference,
            'tag_number' => $this->tag_number,
            'status' => $this->status,
            'status_label' => $this->status_label,
            'travellers_count' => (int) $this->travellers_count,
            'total_amount' => Money::round($this->total_amount),
            'amount_paid' => Money::round($this->amount_paid),
            'balance' => $this->balance(),
            'departure_date' => $this->departure_date?->format('Y-m-d'),
            'return_date' => $this->return_date?->format('Y-m-d'),
            'package' => $this->whenLoaded('packageType', fn () => new PackageTypeResource($this->packageType)),
            'airline_id' => $this->airline_id,
            'airline' => $this->relationLoaded('airline') && $this->airline
                ? ['id' => $this->airline->id, 'name' => $this->airline->name, 'iata_code' => $this->airline->iata_code]
                : null,
            'hotel_id' => $this->hotel_id,
            'hotel' => $this->relationLoaded('hotel') && $this->hotel
                ? ['id' => $this->hotel->id, 'name' => $this->hotel->name, 'city' => $this->hotel->city]
                : null,
            'trip_type' => $this->trip_type,
            'qr_payload' => app(QrService::class)->bookingPayload($this->resource),
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
