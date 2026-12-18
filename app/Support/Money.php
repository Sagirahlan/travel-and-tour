<?php

namespace App\Support;

final class Money
{
    public static function round(mixed $amount): float
    {
        return round((float) $amount, 2);
    }

    public static function naira(mixed $amount): string
    {
        return '₦'.number_format((float) $amount, 2);
    }

    public static function raw(mixed $amount): string
    {
        return number_format((float) $amount, 2, '.', '');
    }
}
