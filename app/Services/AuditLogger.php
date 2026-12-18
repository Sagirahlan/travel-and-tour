<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Throwable;

class AuditLogger
{
    public function log(
        string $action,
        string $description,
        ?Model $auditable = null,
        array $meta = [],
        ?User $user = null,
    ): AuditLog {
        $request = null;

        if (! app()->runningInConsole()) {
            try {
                $request = request();
            } catch (Throwable) {
                $request = null;
            }
        }

        $user ??= $request?->user();

        return AuditLog::create([
            'user_id' => $user?->id,
            'action' => $action,
            'auditable_type' => $auditable ? $auditable::class : null,
            'auditable_id' => $auditable?->getKey(),
            'description' => $description,
            'meta' => $meta === [] ? null : $meta,
            'ip_address' => $request?->ip(),
            'user_agent' => $request?->userAgent(),
        ]);
    }
}
