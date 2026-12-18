<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class PackageType extends Model
{
    protected $fillable = [
        'code',
        'name',
        'slug',
        'country',
        'tagline',
        'description',
        'base_price',
        'low_season_multiplier',
        'high_season_multiplier',
        'peak_season_multiplier',
        'airline_id',
        'hotel_id',
        'trip_type',
        'slot_limit',
        'duration_days',
        'icon',
        'accent_color',
        'is_active',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'base_price' => 'float',
            'low_season_multiplier' => 'float',
            'high_season_multiplier' => 'float',
            'peak_season_multiplier' => 'float',
            'slot_limit' => 'integer',
            'duration_days' => 'integer',
            'is_active' => 'boolean',
            'sort_order' => 'integer',
        ];
    }

    public function bookings(): HasMany
    {
        return $this->hasMany(Booking::class);
    }

    public function tagSequences(): HasMany
    {
        return $this->hasMany(TagSequence::class);
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('is_active', true);
    }

    public function multiplierForSeason(string $season): float
    {
        return match ($season) {
            'low' => (float) $this->low_season_multiplier,
            'high' => (float) $this->high_season_multiplier,
            'peak' => (float) $this->peak_season_multiplier,
            default => 1.00,
        };
    }

    public function priceForSeason(string $season): float
    {
        return round((float) $this->base_price * $this->multiplierForSeason($season), 2);
    }

    public function slotsTaken(): int
    {
        return (int) $this->bookings()
            ->whereNotIn('status', ['cancelled', 'refunded'])
            ->sum('travellers_count');
    }

    public function slotsRemaining(): int
    {
        return max(0, (int) $this->slot_limit - $this->slotsTaken());
    }

    public function airline(): BelongsTo
    {
        return $this->belongsTo(Airline::class);
    }

    public function hotel(): BelongsTo
    {
        return $this->belongsTo(Hotel::class);
    }
}
