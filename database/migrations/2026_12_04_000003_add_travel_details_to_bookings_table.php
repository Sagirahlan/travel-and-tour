<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('bookings', function (Blueprint $table) {
            $table->foreignId('airline_id')->nullable()->after('package_type_id')->constrained('airlines')->nullOnDelete();
            $table->foreignId('hotel_id')->nullable()->after('airline_id')->constrained('hotels')->nullOnDelete();
            $table->string('trip_type', 20)->nullable()->after('hotel_id');
        });

        // Existing bookings inherit the package defaults once, then keep their own copy.
        DB::table('bookings')->update([
            'airline_id' => DB::raw('(SELECT airline_id FROM package_types WHERE package_types.id = bookings.package_type_id)'),
            'hotel_id' => DB::raw('(SELECT hotel_id FROM package_types WHERE package_types.id = bookings.package_type_id)'),
            'trip_type' => DB::raw('(SELECT trip_type FROM package_types WHERE package_types.id = bookings.package_type_id)'),
        ]);
    }

    public function down(): void
    {
        Schema::table('bookings', function (Blueprint $table) {
            $table->dropForeign(['airline_id']);
            $table->dropForeign(['hotel_id']);
            $table->dropColumn(['airline_id', 'hotel_id', 'trip_type']);
        });
    }
};
