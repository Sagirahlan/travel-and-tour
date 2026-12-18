<?php

namespace App\Http\Resources;

use App\Models\Hotel;
use App\Support\Money;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class HotelResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'city' => $this->city,
            'country' => $this->country,
            'star_rating' => (int) $this->star_rating,
            'fee_type' => $this->fee_type,
            'fee_label' => $this->feeLabel(),
            'fee_amount' => Money::round($this->fee_amount),
            'room_types' => collect($this->roomTypeFees())->map(fn (array $fee) => [
                'type' => $fee['type'],
                'label' => Hotel::ROOM_LABELS[$fee['type']] ?? $fee['type'],
                'fee_amount' => $fee['fee_amount'] === null ? null : Money::round($fee['fee_amount']),
            ])->all(),
            'contact_phone' => $this->contact_phone,
            'is_active' => (bool) $this->is_active,
        ];
    }
}
