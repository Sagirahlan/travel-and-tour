<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('package_types', function (Blueprint $table) {
            $table->string('country')->default('Nigeria')->after('slug');
        });

        $map = [
            'UMR' => 'Saudi Arabia',
            'HAJ' => 'Saudi Arabia',
            'SAF' => 'Kenya',
            'HON' => 'Maldives',
            'HOL' => 'United Arab Emirates',
            'COR' => 'Nigeria',
        ];

        foreach ($map as $code => $country) {
            DB::table('package_types')->where('code', $code)->update(['country' => $country]);
        }

        DB::table('package_types')->where('country', '')->update(['country' => 'Nigeria']);
    }

    public function down(): void
    {
        Schema::table('package_types', function (Blueprint $table) {
            $table->dropColumn('country');
        });
    }
};
