<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\Setting\UpdateSettingsRequest;
use App\Models\Setting;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SettingController extends Controller
{
    public function __construct(private readonly AuditLogger $auditLogger) {}

    public function index(): JsonResponse
    {
        return response()->json(['data' => $this->values()]);
    }

    public function update(UpdateSettingsRequest $request): JsonResponse
    {
        $data = $request->validated();

        foreach ($data as $key => $value) {
            Setting::query()->updateOrCreate(
                ['key' => $key],
                ['value' => (string) $value],
            );
        }

        $this->auditLogger->log(
            'settings.updated',
            'Company settings were updated.',
            null,
            ['changes' => array_keys($data)],
            $request->user(),
        );

        return response()->json(['data' => $this->values()]);
    }

    private function values(): array
    {
        $values = Setting::values();

        return [
            'company_name' => $values['company_name'],
            'company_address' => $values['company_address'],
            'company_phone' => $values['company_phone'],
            'company_email' => $values['company_email'],
            'whatsapp_number' => $values['whatsapp_number'],
            'deposit_percent' => (int) $values['deposit_percent'],
            'currency' => $values['currency'],
        ];
    }
}
