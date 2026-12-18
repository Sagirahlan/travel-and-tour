<?php

namespace App\Http\Requests\Api\Hotel;

use Illuminate\Foundation\Http\FormRequest;

class StoreHotelRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:120'],
            'city' => ['required', 'string', 'max:100'],
            'country' => ['required', 'string', 'max:100'],
            'star_rating' => ['nullable', 'integer', 'min:1', 'max:5'],
            'fee_type' => ['nullable', 'in:per_night,per_booking,percentage'],
            'fee_amount' => ['required', 'numeric', 'min:0'],
            'room_types' => ['sometimes', 'array'],
            'room_types.*.type' => ['required_with:room_types', 'in:single,double,twin,deluxe,suite'],
            'room_types.*.fee_amount' => ['nullable', 'numeric', 'min:0'],
            'contact_phone' => ['nullable', 'string', 'max:30'],
            'is_active' => ['nullable', 'boolean'],
        ];
    }
}
