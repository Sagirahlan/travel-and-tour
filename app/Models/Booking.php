<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Booking extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'reference',
        'client_id',
        'package_type_id',
        'airline_id',
        'hotel_id',
        'trip_type',
        'cabin_class',
        'room_type',
        'staff_id',
        'travellers_count',
        'per_person_price',
        'season',
        'season_multiplier',
        'total_amount',
        'amount_paid',
        'status',
        'tag_number',
        'tag_issued_at',
        'departure_date',
        'return_date',
        'visa_status',
        'flight_status',
        'hotel_status',
        'cancellation_reason',
        'cancelled_at',
        'refunded_amount',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'travellers_count' => 'integer',
            'per_person_price' => 'float',
            'season_multiplier' => 'float',
            'total_amount' => 'float',
            'amount_paid' => 'float',
            'refunded_amount' => 'float',
            'tag_issued_at' => 'datetime',
            'departure_date' => 'date',
            'return_date' => 'date',
            'cancelled_at' => 'datetime',
        ];
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function packageType(): BelongsTo
    {
        return $this->belongsTo(PackageType::class);
    }

    public function airline(): BelongsTo
    {
        return $this->belongsTo(Airline::class);
    }

    public function hotel(): BelongsTo
    {
        return $this->belongsTo(Hotel::class);
    }

    public function staff(): BelongsTo
    {
        return $this->belongsTo(User::class, 'staff_id');
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    public function documents(): HasMany
    {
        return $this->hasMany(Document::class);
    }

    public function reminders(): HasMany
    {
        return $this->hasMany(Reminder::class);
    }

    public function travelUpdates(): HasMany
    {
        return $this->hasMany(TravelUpdate::class);
    }

    public function scopeStatus(Builder $query, ?string $status): Builder
    {
        return $status ? $query->where('status', $status) : $query;
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->whereNotIn('status', ['cancelled', 'refunded']);
    }

    public function scopeSearch(Builder $query, ?string $term): Builder
    {
        if ($term === null || trim($term) === '') {
            return $query;
        }

        $like = '%'.trim($term).'%';

        return $query->where(function (Builder $query) use ($like) {
            $query->where('reference', 'like', $like)
                ->orWhere('tag_number', 'like', $like)
                ->orWhereHas('client', function (Builder $client) use ($like) {
                    $client->where('name', 'like', $like)->orWhere('phone', 'like', $like);
                });
        });
    }

    public function getStatusLabelAttribute(): string
    {
        return match ($this->status) {
            'awaiting_deposit' => 'Awaiting deposit',
            'active' => 'Active',
            'paid' => 'Paid',
            'cancelled' => 'Cancelled',
            'refunded' => 'Refunded',
            default => ucfirst(str_replace('_', ' ', (string) $this->status)),
        };
    }

    public function balance(): float
    {
        return round(max(0, (float) $this->total_amount - (float) $this->amount_paid), 2);
    }

    public function minimumDeposit(?int $percent = null): float
    {
        $percent ??= Setting::depositPercent();

        return round((float) $this->total_amount * $percent / 100, 2);
    }

    public function depositPaid(?int $percent = null): bool
    {
        return (float) $this->amount_paid + 0.0001 >= $this->minimumDeposit($percent);
    }

    public function progressPercent(): int
    {
        $total = (float) $this->total_amount;

        if ($total <= 0) {
            return 0;
        }

        return (int) round(min(100, max(0, (float) $this->amount_paid / $total * 100)));
    }

    public function isFullyPaid(): bool
    {
        return (float) $this->amount_paid + 0.0001 >= (float) $this->total_amount;
    }
}
