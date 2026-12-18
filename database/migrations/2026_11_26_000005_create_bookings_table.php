<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('bookings', function (Blueprint $table) {
            $table->id();
            $table->string('reference', 50)->unique();
            $table->foreignId('client_id')->constrained('clients')->cascadeOnDelete();
            $table->foreignId('package_type_id')->constrained('package_types')->restrictOnDelete();
            $table->foreignId('staff_id')->nullable()->constrained('users')->nullOnDelete();
            $table->integer('travellers_count');
            $table->decimal('per_person_price', 12, 2);
            $table->string('season', 20)->default('regular');
            $table->decimal('season_multiplier', 5, 2)->default(1.00);
            $table->decimal('total_amount', 12, 2);
            $table->decimal('amount_paid', 12, 2)->default(0);
            $table->string('status', 30)->default('awaiting_deposit')->index();
            $table->string('tag_number', 50)->unique()->nullable();
            $table->timestamp('tag_issued_at')->nullable();
            $table->date('departure_date')->nullable();
            $table->date('return_date')->nullable();
            $table->string('visa_status', 30)->default('pending');
            $table->string('flight_status', 30)->default('pending');
            $table->string('hotel_status', 30)->default('pending');
            $table->string('cancellation_reason', 500)->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->decimal('refunded_amount', 12, 2)->default(0);
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['client_id', 'status']);
            $table->index(['package_type_id', 'status']);
            $table->index(['staff_id', 'status']);
            $table->index('departure_date');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('bookings');
    }
};
