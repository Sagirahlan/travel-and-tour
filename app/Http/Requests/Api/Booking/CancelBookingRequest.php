<?php

namespace App\Http\Requests\Api\Booking;

use Illuminate\Foundation\Http\FormRequest;

class CancelBookingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'reason' => ['required', 'string', 'max:500'],
            'refund_amount' => ['nullable', 'numeric', 'min:0'],
            'method' => ['nullable', 'string', 'in:cash,transfer,card,pos,ussd'],
            'reference' => ['nullable', 'string', 'max:100'],
        ];
    }
}
