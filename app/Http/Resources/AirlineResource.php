<?php

namespace App\Http\Resources;

use App\Models\Airline;
use App\Support\Money;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AirlineResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'iata_code' => $this->iata_code,
            'country' => $this->country,
            'fee_type' => $this->fee_type,
            'fee_label' => $this->feeLabel(),
            'fee_amount' => Money::round($this->fee_amount),
            'classes' => collect($this->classFees())->map(fn (array $fee) => [
                'class' => $fee['class'],
                'label' => Airline::CABIN_LABELS[$fee['class']] ?? $fee['class'],
                'fee_amount' => $fee['fee_amount'] === null ? null : Money::round($fee['fee_amount']),
            ])->all(),
            'is_active' => (bool) $this->is_active,
        ];
    }
}
