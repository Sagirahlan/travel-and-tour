<?php

use App\Models\Airline;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('airlines', function (Blueprint $table) {
            $table->json('classes')->nullable()->after('fee_amount');
        });

        // Backfill: derive the four cabin fees from the existing flat fee.
        Airline::query()->chunkById(100, function ($airlines) {
            foreach ($airlines as $airline) {
                $base = (float) $airline->fee_amount;
                $airline->forceFill([
                    'classes' => [
                        ['class' => 'economy', 'fee_amount' => $base],
                        ['class' => 'premium_economy', 'fee_amount' => round($base * 1.30)],
                        ['class' => 'business', 'fee_amount' => round($base * 1.70)],
                        ['class' => 'first', 'fee_amount' => round($base * 2.40)],
                    ],
                ])->save();
            }
        });
    }

    public function down(): void
    {
        Schema::table('airlines', function (Blueprint $table) {
            $table->dropColumn('classes');
        });
    }
};
