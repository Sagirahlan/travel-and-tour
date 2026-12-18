<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('package_types', function (Blueprint $table) {
            $table->id();
            $table->string('code', 3)->unique();
            $table->string('name');
            $table->string('slug')->unique();
            $table->string('tagline');
            $table->text('description');
            $table->decimal('base_price', 12, 2);
            $table->decimal('low_season_multiplier', 5, 2)->default(0.90);
            $table->decimal('high_season_multiplier', 5, 2)->default(1.15);
            $table->decimal('peak_season_multiplier', 5, 2)->default(1.30);
            $table->integer('slot_limit');
            $table->integer('duration_days');
            $table->string('icon');
            $table->string('accent_color', 20);
            $table->boolean('is_active')->default(true);
            $table->integer('sort_order')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('package_types');
    }
};
