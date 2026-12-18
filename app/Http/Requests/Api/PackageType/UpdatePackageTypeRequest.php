<?php

namespace App\Http\Requests\Api\PackageType;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdatePackageTypeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $package = $this->route('packageType');

        return [
            'code' => ['sometimes', 'required', 'string', 'size:3', 'alpha', Rule::unique('package_types', 'code')->ignore($package?->id)],
            'name' => ['sometimes', 'required', 'string', 'max:100'],
            'country' => ['sometimes', 'required', 'string', 'max:100'],
            'airline_id' => ['sometimes', 'nullable', 'integer', 'exists:airlines,id'],
            'hotel_id' => ['sometimes', 'nullable', 'integer', 'exists:hotels,id'],
            'trip_type' => ['sometimes', 'nullable', 'string', 'in:one_way,round_trip'],
            'tagline' => ['sometimes', 'required', 'string', 'max:150'],
            'description' => ['sometimes', 'required', 'string', 'max:1000'],
            'base_price' => ['sometimes', 'required', 'numeric', 'min:1000'],
            'low_season_multiplier' => ['sometimes', 'nullable', 'numeric', 'min:0.5', 'max:2'],
            'high_season_multiplier' => ['sometimes', 'nullable', 'numeric', 'min:0.5', 'max:2'],
            'peak_season_multiplier' => ['sometimes', 'nullable', 'numeric', 'min:0.5', 'max:2'],
            'slot_limit' => ['sometimes', 'required', 'integer', 'min:1', 'max:500'],
            'duration_days' => ['sometimes', 'required', 'integer', 'min:1', 'max:365'],
            'icon' => ['sometimes', 'nullable', 'string', 'max:50'],
            'accent_color' => ['sometimes', 'nullable', 'string', 'max:20'],
            'is_active' => ['sometimes', 'nullable', 'boolean'],
        ];
    }
}
