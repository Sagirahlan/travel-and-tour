<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // The reference is derived from the booking id and assigned right
        // after the initial insert, so the column must allow NULL. SQLite
        // rebuilds the table on change(), so the unique index has to be
        // dropped and re-added around it.
        Schema::table('bookings', function (Blueprint $table) {
            $table->dropUnique(['reference']);
        });

        Schema::table('bookings', function (Blueprint $table) {
            $table->string('reference', 50)->nullable()->change();
        });

        Schema::table('bookings', function (Blueprint $table) {
            $table->unique('reference');
        });
    }

    public function down(): void
    {
        Schema::table('bookings', function (Blueprint $table) {
            $table->dropUnique(['reference']);
        });

        Schema::table('bookings', function (Blueprint $table) {
            $table->string('reference', 50)->change();
        });

        Schema::table('bookings', function (Blueprint $table) {
            $table->unique('reference');
        });
    }
};
