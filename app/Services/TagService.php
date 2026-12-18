<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\PackageType;
use App\Models\TagSequence;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;

class TagService
{
    public function generate(PackageType $packageType, CarbonInterface|string|null $at = null): string
    {
        $date = $at === null ? CarbonImmutable::now() : CarbonImmutable::parse($at);
        $year = (int) $date->format('Y');
        $shortYear = $date->format('y');

        return DB::transaction(function () use ($packageType, $year, $shortYear) {
            $sequence = TagSequence::query()
                ->where('package_type_id', $packageType->id)
                ->where('year', $year)
                ->lockForUpdate()
                ->first();

            if ($sequence === null) {
                $sequence = TagSequence::create([
                    'package_type_id' => $packageType->id,
                    'year' => $year,
                    'last_number' => 0,
                ]);
            }

            $sequence->last_number = (int) $sequence->last_number + 1;
            $sequence->save();

            return sprintf('%s-%s-%04d', strtoupper((string) $packageType->code), $shortYear, $sequence->last_number);
        });
    }

    public function qrPayload(Booking $booking): string
    {
        $booking->loadMissing(['client', 'packageType']);

        return implode('|', [
            'STEADFAST',
            (string) ($booking->tag_number ?? ''),
            (string) ($booking->client?->name ?? ''),
            (string) ($booking->packageType?->name ?? ''),
            $booking->departure_date?->format('Y-m-d') ?? '',
            (string) $booking->travellers_count,
        ]);
    }
}
