<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Payment extends Model
{
    protected $fillable = [
        'booking_id',
        'client_id',
        'staff_id',
        'type',
        'amount',
        'method',
        'reference',
        'receipt_number',
        'paid_at',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'float',
            'paid_at' => 'datetime',
        ];
    }

    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class);
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function staff(): BelongsTo
    {
        return $this->belongsTo(User::class, 'staff_id');
    }

    public function scopeType(Builder $query, ?string $type): Builder
    {
        return $type ? $query->where('type', $type) : $query;
    }

    public function scopeMethod(Builder $query, ?string $method): Builder
    {
        return $method ? $query->where('method', $method) : $query;
    }

    public function scopePaidBetween(Builder $query, mixed $from = null, mixed $to = null): Builder
    {
        if ($from) {
            $query->where('paid_at', '>=', $from);
        }

        if ($to) {
            $query->where('paid_at', '<=', $to);
        }

        return $query;
    }
}
