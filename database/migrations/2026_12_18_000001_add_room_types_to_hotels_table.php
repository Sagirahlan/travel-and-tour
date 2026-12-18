<?php

use App\Models\Hotel;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('hotels', function (Blueprint $table) {
            $table->json('room_types')->nullable()->after('fee_amount');
        });

        // Backfill: derive room rates from the existing flat fee.
        Hotel::query()->chunkById(100, function ($hotels) {
            foreach ($hotels as $hotel) {
                $base = (float) $hotel->fee_amount;
                $hotel->forceFill([
                    'room_types' => [
                        ['type' => 'single', 'fee_amount' => $base],
                        ['type' => 'double', 'fee_amount' => round($base * 1.25)],
                        ['type' => 'twin', 'fee_amount' => round($base * 1.25)],
                        ['type' => 'deluxe', 'fee_amount' => round($base * 1.60)],
                        ['type' => 'suite', 'fee_amount' => round($base * 2.20)],
                    ],
                ])->save();
            }
        });
    }

    public function down(): void
    {
        Schema::table('hotels', function (Blueprint $table) {
            $table->dropColumn('room_types');
        });
    }
};
