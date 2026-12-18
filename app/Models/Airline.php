<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

class Airline extends Model
{
    public const FEE_PER_PASSENGER = 'per_passenger';
    public const FEE_PER_BOOKING = 'per_booking';
    public const FEE_PERCENTAGE = 'percentage';

    public const CABIN_CLASSES = ['economy', 'premium_economy', 'business', 'first'];

    public const CABIN_LABELS = [
        'economy' => 'Economy',
        'premium_economy' => 'Premium Economy',
        'business' => 'Business',
        'first' => 'First',
    ];

    protected $fillable = [
        'name',
        'iata_code',
        'country',
        'fee_type',
        'fee_amount',
        'classes',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'fee_amount' => 'float',
            'classes' => 'array',
            'is_active' => 'boolean',
        ];
    }

    /**
     * Normalised cabin fees: every known class present, null when not offered.
     *
     * @return array<int, array{class: string, fee_amount: float|null}>
     */
    public function classFees(): array
    {
        $provided = collect($this->classes ?? [])
            ->filter(fn ($entry) => in_array($entry['class'] ?? null, self::CABIN_CLASSES, true))
            ->mapWithKeys(fn ($entry) => [
                $entry['class'] => isset($entry['fee_amount']) && $entry['fee_amount'] !== null
                    ? (float) $entry['fee_amount']
                    : null,
            ]);

        return collect(self::CABIN_CLASSES)
            ->map(fn (string $class) => [
                'class' => $class,
                'fee_amount' => $provided->get($class),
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
            self::FEE_PER_PASSENGER => 'Per passenger',
            self::FEE_PER_BOOKING => 'Per booking',
            self::FEE_PERCENTAGE => 'Percent',
            default => (string) $this->fee_type,
        };
    }
}
