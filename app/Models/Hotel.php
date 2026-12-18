<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

class Hotel extends Model
{
    public const FEE_PER_NIGHT = 'per_night';

    public const FEE_PER_BOOKING = 'per_booking';

    public const FEE_PERCENTAGE = 'percentage';

    public const ROOM_TYPES = ['single', 'double', 'twin', 'deluxe', 'suite'];

    public const ROOM_LABELS = [
        'single' => 'Single',
        'double' => 'Double',
        'twin' => 'Twin',
        'deluxe' => 'Deluxe',
        'suite' => 'Suite',
    ];

    protected $fillable = [
        'name',
        'city',
        'country',
        'star_rating',
        'fee_type',
        'fee_amount',
        'room_types',
        'contact_phone',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'star_rating' => 'integer',
            'fee_amount' => 'float',
            'room_types' => 'array',
            'is_active' => 'boolean',
        ];
    }

    /**
     * Normalised room rates: every known room type present, null when not offered.
     *
     * @return array<int, array{type: string, fee_amount: float|null}>
     */
    public function roomTypeFees(): array
    {
        $provided = collect($this->room_types ?? [])
            ->filter(fn ($entry) => in_array($entry['type'] ?? null, self::ROOM_TYPES, true))
            ->mapWithKeys(fn ($entry) => [
                $entry['type'] => isset($entry['fee_amount']) && $entry['fee_amount'] !== null
                    ? (float) $entry['fee_amount']
                    : null,
            ]);

        return collect(self::ROOM_TYPES)
            ->map(fn (string $type) => [
                'type' => $type,
                'fee_amount' => $provided->get($type),
            ])
            ->all();
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('is_active', true);
    }

    public function feeLabel(): string
    {
        return match ($this->fee_type) {
            self::FEE_PER_NIGHT => 'Per night',
            self::FEE_PER_BOOKING => 'Per booking',
            self::FEE_PERCENTAGE => 'Percent',
            default => (string) $this->fee_type,
        };
    }
}
