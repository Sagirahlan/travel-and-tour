<?php

namespace App\Http\Requests\Api\Document;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreDocumentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $clientId = $this->route('client')?->id;

        return [
            'file' => ['required', 'file', 'mimes:jpg,jpeg,png,pdf', 'max:5120'],
            'type' => ['required', 'string', 'in:passport,photo,other'],
            'booking_id' => [
                'nullable',
                'integer',
                Rule::exists('bookings', 'id')->where('client_id', $clientId),
            ],
        ];
    }

    public function messages(): array
    {
        return [
            'file.mimes' => 'The file must be a JPG, JPEG, PNG or PDF document.',
            'file.max' => 'The file may not be larger than 5 MB.',
            'booking_id.exists' => 'The selected booking does not belong to this client.',
        ];
    }
}
