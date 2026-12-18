<?php

namespace App\Http\Requests\Api\Booking;

use Illuminate\Foundation\Http\FormRequest;

class UpdateBookingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'airline_id' => ['sometimes', 'nullable', 'integer', 'exists:airlines,id'],
            'hotel_id' => ['sometimes', 'nullable', 'integer', 'exists:hotels,id'],
            'trip_type' => ['sometimes', 'nullable', 'string', 'in:one_way,round_trip'],
            'cabin_class' => ['sometimes', 'nullable', 'string', 'in:economy,premium_economy,business,first'],
            'room_type' => ['sometimes', 'nullable', 'string', 'in:single,double,twin,deluxe,suite'],
            'travellers_count' => ['sometimes', 'required', 'integer', 'min:1', 'max:100'],
            'season' => ['sometimes', 'required', 'string', 'in:low,regular,high,peak'],
            'per_person_price' => ['sometimes', 'required', 'numeric', 'min:1'],
            'departure_date' => ['sometimes', 'nullable', 'date'],
            'return_date' => ['sometimes', 'nullable', 'date'],
            'notes' => ['sometimes', 'nullable', 'string', 'max:2000'],
        ];
    }
}
