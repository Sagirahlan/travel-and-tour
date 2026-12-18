<?php

namespace App\Http\Resources;

use App\Support\Money;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PaymentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'receipt_number' => $this->receipt_number,
            'type' => $this->type,
            'amount' => Money::round($this->amount),
            'method' => $this->method,
            'reference' => $this->reference,
            'paid_at' => $this->paid_at?->toISOString(),
            'notes' => $this->notes,
            'booking_id' => $this->booking_id,
            'client_id' => $this->client_id,
            'client' => $this->whenLoaded('client', fn () => [
                'id' => $this->client->id,
                'name' => $this->client->name,
                'phone' => $this->client->phone,
            ]),
            'booking' => $this->whenLoaded('booking', fn () => [
                'id' => $this->booking->id,
                'reference' => $this->booking->reference,
                'tag_number' => $this->booking->tag_number,
                'status' => $this->booking->status,
            ]),
            'staff' => $this->whenLoaded('staff', fn () => $this->staff ? new UserSummaryResource($this->staff) : null),
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
