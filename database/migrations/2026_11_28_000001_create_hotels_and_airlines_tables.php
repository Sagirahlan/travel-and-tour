<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('hotels', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('city');
            $table->string('country');
            $table->unsignedTinyInteger('star_rating')->default(3);
            // per_night: charged per room-night, per_booking: flat per booking,
            // percentage: share of the package price.
            $table->string('fee_type', 20)->default('per_night');
            $table->decimal('fee_amount', 12, 2)->default(0);
            $table->string('contact_phone', 30)->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('airlines', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('iata_code', 3)->unique();
            $table->string('country');
            // per_passenger: charged per traveller, per_booking: flat per booking,
            // percentage: share of the package price.
            $table->string('fee_type', 20)->default('per_passenger');
            $table->decimal('fee_amount', 12, 2)->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('airlines');
        Schema::dropIfExists('hotels');
    }
};
