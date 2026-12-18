<?php

namespace App\Http\Resources;

use App\Models\Airline;
use App\Models\Hotel;
use App\Models\Setting;
use App\Services\QrService;
use App\Support\Money;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class BookingResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $depositPercent = Setting::depositPercent();
        $total = Money::round($this->total_amount);
        $paid = Money::round($this->amount_paid);
        $minimumDeposit = Money::round($total * $depositPercent / 100);

        return [
            'id' => $this->id,
            'reference' => $this->reference,
            'tag_number' => $this->tag_number,
            'tag' => $this->tag_number,
            'tag_issued_at' => $this->tag_issued_at?->toISOString(),
            'status' => $this->status,
            'status_label' => $this->status_label,
            'client' => $this->whenLoaded('client', fn () => new ClientResource($this->client)),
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
            'cabin_class' => $this->cabin_class,
            'cabin_class_label' => $this->cabin_class
                ? (Airline::CABIN_LABELS[$this->cabin_class] ?? $this->cabin_class)
                : null,
            'room_type' => $this->room_type,
            'room_type_label' => $this->room_type
                ? (Hotel::ROOM_LABELS[$this->room_type] ?? $this->room_type)
                : null,
            'qr_payload' => app(QrService::class)->bookingPayload($this->resource),
            'staff' => $this->whenLoaded('staff', fn () => $this->staff ? new UserSummaryResource($this->staff) : null),
            'travellers_count' => (int) $this->travellers_count,
            'per_person_price' => Money::round($this->per_person_price),
            'season' => $this->season,
            'season_multiplier' => round((float) $this->season_multiplier, 2),
            'total_amount' => $total,
            'amount_paid' => $paid,
            'balance' => Money::round(max(0, $total - $paid)),
            'deposit_percent' => $depositPercent,
            'minimum_deposit' => $minimumDeposit,
            'deposit_paid' => $paid + 0.0001 >= $minimumDeposit,
            'progress_percent' => $this->progressPercent(),
            'refunded_amount' => Money::round($this->refunded_amount),
            'departure_date' => $this->departure_date?->format('Y-m-d'),
            'return_date' => $this->return_date?->format('Y-m-d'),
            'visa_status' => $this->visa_status,
            'flight_status' => $this->flight_status,
            'hotel_status' => $this->hotel_status,
            'cancellation_reason' => $this->cancellation_reason,
            'cancelled_at' => $this->cancelled_at?->toISOString(),
            'notes' => $this->notes,
            'payments' => $this->whenLoaded('payments', fn () => PaymentResource::collection($this->payments)),
            'documents' => $this->whenLoaded('documents', fn () => DocumentResource::collection($this->documents)),
            'reminders' => $this->whenLoaded('reminders', fn () => ReminderResource::collection($this->reminders)),
            'travel_updates' => $this->whenLoaded('travelUpdates', fn () => TravelUpdateResource::collection($this->travelUpdates)),
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
