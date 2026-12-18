<?php

namespace App\Http\Requests\Api\Airline;

use Illuminate\Foundation\Http\FormRequest;

class StoreAirlineRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:120'],
            'iata_code' => ['required', 'string', 'size:3', 'alpha', 'unique:airlines,iata_code'],
            'country' => ['required', 'string', 'max:100'],
            'fee_type' => ['nullable', 'in:per_passenger,per_booking,percentage'],
            'fee_amount' => ['nullable', 'numeric', 'min:0', 'required_without:classes'],
            'classes' => ['sometimes', 'array'],
            'classes.*.class' => ['required_with:classes', 'in:economy,premium_economy,business,first'],
            'classes.*.fee_amount' => ['nullable', 'numeric', 'min:0'],
            'is_active' => ['nullable', 'boolean'],
        ];
    }
}
