<?php

namespace App\Http\Requests\Api\Airline;

use Illuminate\Foundation\Http\FormRequest;

class UpdateAirlineRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['sometimes', 'string', 'max:120'],
            'iata_code' => ['sometimes', 'string', 'size:3', 'alpha'],
            'country' => ['sometimes', 'string', 'max:100'],
            'fee_type' => ['nullable', 'in:per_passenger,per_booking,percentage'],
            'fee_amount' => ['sometimes', 'numeric', 'min:0'],
            'classes' => ['sometimes', 'array'],
            'classes.*.class' => ['required_with:classes', 'in:economy,premium_economy,business,first'],
            'classes.*.fee_amount' => ['nullable', 'numeric', 'min:0'],
            'is_active' => ['nullable', 'boolean'],
        ];
    }
}
