<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Setting extends Model
{
    public const DEFAULTS = [
        'company_name' => 'Steadfast Tech Travel & Tours',
        'company_address' => '12 Adeola Odeku Street, Victoria Island, Lagos',
        'company_phone' => '+234 803 000 0000',
        'company_email' => 'hello@steadfasttech.test',
        'whatsapp_number' => '+234 803 000 0000',
        'deposit_percent' => '30',
        'currency' => 'NGN',
    ];

    protected $fillable = [
        'key',
        'value',
    ];

    public static function values(): array
    {
        $stored = static::query()->pluck('value', 'key')->all();

        return array_merge(self::DEFAULTS, $stored);
    }

    public static function value(string $key, mixed $default = null): mixed
    {
        $stored = static::query()->where('key', $key)->value('value');

        return $stored ?? $default ?? (self::DEFAULTS[$key] ?? null);
    }

    public static function depositPercent(): int
    {
        return max(1, min(100, (int) static::value('deposit_percent', 30)));
    }
}
