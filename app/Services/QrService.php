<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\Client;

class QrService
{
    private const PREFIX = 'STEADFAST';

    private const CLIENT_TYPE = 'CLIENT';

    private const BOOKING_TYPE = 'BOOKING';

    /**
     * Signed payload for a client identity card: STEADFAST|CLIENT|{id}|{signature}
     */
    public function clientPayload(Client $client): string
    {
        $id = (int) $client->id;

        return implode('|', [
            self::PREFIX,
            self::CLIENT_TYPE,
            (string) $id,
            $this->sign('client:'.$id),
        ]);
    }

    /**
     * Signed payload for a single booking: STEADFAST|BOOKING|{id}|{signature}
     */
    public function bookingPayload(Booking $booking): string
    {
        $id = (int) $booking->id;

        return implode('|', [
            self::PREFIX,
            self::BOOKING_TYPE,
            (string) $id,
            $this->sign('booking:'.$id),
        ]);
    }

    public function resolveClient(string $payload): ?Client
    {
        $id = $this->verifiedId($payload, self::CLIENT_TYPE);

        return $id === null ? null : Client::query()->find($id);
    }

    public function resolveBooking(string $payload): ?Booking
    {
        $id = $this->verifiedId($payload, self::BOOKING_TYPE);

        return $id === null ? null : Booking::query()->find($id);
    }

    private function verifiedId(string $payload, string $type): ?int
    {
        $parts = explode('|', trim($payload));

        if (count($parts) !== 4 || $parts[0] !== self::PREFIX || $parts[1] !== $type) {
            return null;
        }

        $id = (int) $parts[2];

        if ($id < 1 || ! hash_equals($this->sign(strtolower($type).':'.$id), $parts[3])) {
            return null;
        }

        return $id;
    }

    private function sign(string $value): string
    {
        return substr(
            hash_hmac('sha256', $value, (string) config('app.key')),
            0,
            16,
        );
    }
}
