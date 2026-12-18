<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('package_types', function (Blueprint $table) {
            $table->foreignId('airline_id')->nullable()->after('country')->constrained('airlines')->nullOnDelete();
            $table->foreignId('hotel_id')->nullable()->after('airline_id')->constrained('hotels')->nullOnDelete();
            $table->string('trip_type', 20)->nullable()->after('hotel_id');
        });
    }

    public function down(): void
    {
        Schema::table('package_types', function (Blueprint $table) {
            $table->dropForeign(['airline_id']);
            $table->dropForeign(['hotel_id']);
            $table->dropColumn(['airline_id', 'hotel_id', 'trip_type']);
        });
    }
};
