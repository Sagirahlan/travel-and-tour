<?php

namespace App\Http\Requests\Api\PackageType;

use Illuminate\Foundation\Http\FormRequest;

class StorePackageTypeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'code' => ['required', 'string', 'size:3', 'alpha', 'unique:package_types,code'],
            'name' => ['required', 'string', 'max:100'],
            'country' => ['required', 'string', 'max:100'],
            'airline_id' => ['nullable', 'integer', 'exists:airlines,id'],
            'hotel_id' => ['nullable', 'integer', 'exists:hotels,id'],
            'trip_type' => ['nullable', 'string', 'in:one_way,round_trip'],
            'tagline' => ['required', 'string', 'max:150'],
            'description' => ['required', 'string', 'max:1000'],
            'base_price' => ['required', 'numeric', 'min:1000'],
            'low_season_multiplier' => ['nullable', 'numeric', 'min:0.5', 'max:2'],
            'high_season_multiplier' => ['nullable', 'numeric', 'min:0.5', 'max:2'],
            'peak_season_multiplier' => ['nullable', 'numeric', 'min:0.5', 'max:2'],
            'slot_limit' => ['required', 'integer', 'min:1', 'max:500'],
            'duration_days' => ['required', 'integer', 'min:1', 'max:365'],
            'icon' => ['nullable', 'string', 'max:50'],
            'accent_color' => ['nullable', 'string', 'max:20'],
            'is_active' => ['nullable', 'boolean'],
        ];
    }
}
