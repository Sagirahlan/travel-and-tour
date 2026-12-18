<?php

namespace App\Http\Requests\Api\Client;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateClientRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $clientId = $this->route('client')?->id;

        return [
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'phone' => ['sometimes', 'required', 'string', 'max:30'],
            'email' => ['sometimes', 'nullable', 'email', 'max:255'],
            'id_type' => ['sometimes', 'required', 'string', 'in:NIN,passport,drivers_license'],
            'id_number' => [
                'sometimes',
                'required',
                'string',
                'max:100',
                Rule::unique('clients', 'id_number')->ignore($clientId),
            ],
            'date_of_birth' => ['sometimes', 'nullable', 'date', 'before:today'],
            'gender' => ['sometimes', 'nullable', 'string', 'in:male,female'],
            'address' => ['sometimes', 'nullable', 'string', 'max:500'],
            'next_of_kin_name' => ['sometimes', 'required', 'string', 'max:255'],
            'next_of_kin_phone' => ['sometimes', 'required', 'string', 'max:30'],
            'next_of_kin_relationship' => ['sometimes', 'nullable', 'string', 'max:100'],
            'next_of_kin_address' => ['sometimes', 'nullable', 'string', 'max:255'],
            'notes' => ['sometimes', 'nullable', 'string', 'max:2000'],
        ];
    }

    public function messages(): array
    {
        return [
            'id_number.unique' => 'This ID number is already registered to another client.',
        ];
    }
}
