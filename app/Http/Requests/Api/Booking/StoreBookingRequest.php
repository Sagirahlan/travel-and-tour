<?php

namespace App\Http\Requests\Api\Booking;

use Illuminate\Foundation\Http\FormRequest;

class StoreBookingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'client_id' => ['required', 'integer', 'exists:clients,id'],
            'package_type_id' => ['required', 'integer', 'exists:package_types,id'],
            'airline_id' => ['nullable', 'integer', 'exists:airlines,id'],
            'hotel_id' => ['nullable', 'integer', 'exists:hotels,id'],
            'trip_type' => ['nullable', 'string', 'in:one_way,round_trip'],
            'cabin_class' => ['nullable', 'string', 'in:economy,premium_economy,business,first'],
            'room_type' => ['nullable', 'string', 'in:single,double,twin,deluxe,suite'],
            'travellers_count' => ['required', 'integer', 'min:1', 'max:100'],
            'season' => ['nullable', 'string', 'in:low,regular,high,peak'],
            'per_person_price' => ['nullable', 'numeric', 'min:1'],
            'departure_date' => ['nullable', 'date'],
            'return_date' => ['nullable', 'date'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ];
    }

    public function messages(): array
    {
        return [
            'client_id.exists' => 'The selected client does not exist.',
            'package_type_id.exists' => 'The selected package type does not exist.',
            'airline_id.exists' => 'The selected airline does not exist.',
            'hotel_id.exists' => 'The selected hotel does not exist.',
            'trip_type.in' => 'The trip type must be one way or round trip.',
        ];
    }
}
