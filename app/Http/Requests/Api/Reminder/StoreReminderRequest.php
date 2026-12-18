<?php

namespace App\Http\Requests\Api\Reminder;

use Illuminate\Foundation\Http\FormRequest;

class StoreReminderRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'channel' => ['required', 'string', 'in:sms,whatsapp'],
            'message' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
