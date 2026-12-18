<?php

namespace App\Services;

use App\Models\User;
use App\Notifications\StaffEvent;

/**
 * Fans an event out to every active staff member (optionally excluding
 * the person who performed the action).
 */
class StaffNotifier
{
    public function announce(
        string $title,
        string $body,
        string $type,
        array $meta = [],
        ?User $except = null,
    ): void {
        User::query()
            ->where('is_active', true)
            ->when($except !== null, fn ($query) => $query->where('id', '!=', $except->id))
            ->each(fn (User $user) => $user->notify(new StaffEvent($title, $body, $type, $meta)));
    }
}
