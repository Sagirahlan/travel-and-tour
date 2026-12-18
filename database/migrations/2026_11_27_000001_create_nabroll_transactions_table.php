<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('nabroll_transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('booking_id')->constrained('bookings')->cascadeOnDelete();
            $table->foreignId('client_id')->constrained('clients')->cascadeOnDelete();
            $table->string('payer_ref')->unique();
            $table->decimal('amount', 12, 2);
            $table->string('transaction_ref')->nullable()->unique();
            $table->string('payment_code')->nullable();
            $table->string('payment_url')->nullable();
            $table->string('status', 20)->default('initiated');
            $table->foreignId('payment_id')->nullable()->constrained('payments')->nullOnDelete();
            $table->json('gateway_response')->nullable();
            $table->dateTime('paid_at')->nullable();
            $table->timestamps();

            $table->index(['booking_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('nabroll_transactions');
    }
};
