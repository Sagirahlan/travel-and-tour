<?php

namespace App\Http\Requests\Api\Setting;

use Illuminate\Foundation\Http\FormRequest;

class UpdateSettingsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'company_name' => ['sometimes', 'required', 'string', 'max:255'],
            'company_address' => ['sometimes', 'nullable', 'string', 'max:500'],
            'company_phone' => ['sometimes', 'nullable', 'string', 'max:30'],
            'company_email' => ['sometimes', 'nullable', 'email', 'max:255'],
            'whatsapp_number' => ['sometimes', 'nullable', 'string', 'max:30'],
            'deposit_percent' => ['sometimes', 'required', 'integer', 'min:1', 'max:100'],
            'currency' => ['sometimes', 'required', 'string', 'max:10'],
        ];
    }
}
