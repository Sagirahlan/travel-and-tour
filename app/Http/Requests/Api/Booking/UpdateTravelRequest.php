<?php

namespace App\Http\Requests\Api\Booking;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class UpdateTravelRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'visa_status' => ['nullable', 'string', 'in:pending,submitted,approved,rejected'],
            'flight_status' => ['nullable', 'string', 'in:pending,booked,ticketed,flown'],
            'hotel_status' => ['nullable', 'string', 'in:pending,reserved,confirmed'],
            'note' => ['nullable', 'string', 'max:1000'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator) {
            if (! $this->filled('visa_status') && ! $this->filled('flight_status') && ! $this->filled('hotel_status')) {
                $validator->errors()->add('status', 'At least one travel status is required.');
            }
        });
    }
}
