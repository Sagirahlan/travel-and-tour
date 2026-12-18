<?php

namespace App\Http\Requests\Api\Client;

use Illuminate\Foundation\Http\FormRequest;

class StoreClientRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['required', 'string', 'max:30'],
            'email' => ['nullable', 'email', 'max:255'],
            'nin' => ['required', 'string', 'max:100', 'unique:clients,nin'],
            'id_type' => ['required', 'string', 'in:NIN,passport,drivers_license'],
            'id_number' => ['required', 'string', 'max:100', 'unique:clients,id_number'],
            'date_of_birth' => ['nullable', 'date', 'before:today'],
            'gender' => ['nullable', 'string', 'in:male,female'],
            'address' => ['nullable', 'string', 'max:500'],
            'next_of_kin_name' => ['required', 'string', 'max:255'],
            'next_of_kin_phone' => ['required', 'string', 'max:30'],
            'next_of_kin_relationship' => ['nullable', 'string', 'max:100'],
            'next_of_kin_address' => ['nullable', 'string', 'max:255'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ];
    }

    public function messages(): array
    {
        return [
            'nin.unique' => 'This NIN is already registered to another client. The same person cannot register twice.',
            'id_number.unique' => 'This passport number is already registered to another client.',
        ];
    }
}
