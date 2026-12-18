<?php

namespace App\Http\Resources;

use App\Support\Money;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PackageTypeResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $taken = $this->slotsTaken();
        $limit = (int) $this->slot_limit;

        return [
            'id' => $this->id,
            'code' => $this->code,
            'name' => $this->name,
            'slug' => $this->slug,
            'country' => $this->country,
            'airline_id' => $this->airline_id,
            'airline' => $this->relationLoaded('airline') && $this->airline
                ? ['id' => $this->airline->id, 'name' => $this->airline->name, 'iata_code' => $this->airline->iata_code]
                : null,
            'hotel_id' => $this->hotel_id,
            'hotel' => $this->relationLoaded('hotel') && $this->hotel
                ? ['id' => $this->hotel->id, 'name' => $this->hotel->name, 'city' => $this->hotel->city]
                : null,
            'trip_type' => $this->trip_type,
            'tagline' => $this->tagline,
            'description' => $this->description,
            'base_price' => Money::round($this->base_price),
            'low_season_multiplier' => round((float) $this->low_season_multiplier, 2),
            'high_season_multiplier' => round((float) $this->high_season_multiplier, 2),
            'peak_season_multiplier' => round((float) $this->peak_season_multiplier, 2),
            'slot_limit' => $limit,
            'slots_taken' => $taken,
            'slots_remaining' => max(0, $limit - $taken),
            'duration_days' => (int) $this->duration_days,
            'icon' => $this->icon,
            'accent_color' => $this->accent_color,
            'is_active' => (bool) $this->is_active,
        ];
    }
}
