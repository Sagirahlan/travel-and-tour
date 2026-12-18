<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TagSequence extends Model
{
    protected $fillable = [
        'package_type_id',
        'year',
        'last_number',
    ];

    protected function casts(): array
    {
        return [
            'year' => 'integer',
            'last_number' => 'integer',
        ];
    }

    public function packageType(): BelongsTo
    {
        return $this->belongsTo(PackageType::class);
    }
}
