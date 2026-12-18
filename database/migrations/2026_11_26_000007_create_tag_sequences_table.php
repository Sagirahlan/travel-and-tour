<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tag_sequences', function (Blueprint $table) {
            $table->id();
            $table->foreignId('package_type_id')->constrained('package_types')->cascadeOnDelete();
            $table->integer('year');
            $table->integer('last_number')->default(0);
            $table->timestamps();

            $table->unique(['package_type_id', 'year']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tag_sequences');
    }
};
