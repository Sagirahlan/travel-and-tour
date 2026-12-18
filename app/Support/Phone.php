<?php

namespace App\Support;

final class Phone
{
    public static function international(?string $phone): string
    {
        $digits = (string) preg_replace('/\D+/', '', (string) $phone);

        if (str_starts_with($digits, '0') && strlen($digits) >= 10) {
            $digits = '234'.substr($digits, 1);
        }

        return $digits;
    }

    public static function whatsapp(?string $phone, string $message): string
    {
        return 'https://wa.me/'.self::international($phone).'?text='.rawurlencode($message);
    }

    public static function sms(?string $phone, string $message): string
    {
        return 'sms:'.self::international($phone).'?body='.rawurlencode($message);
    }
}
