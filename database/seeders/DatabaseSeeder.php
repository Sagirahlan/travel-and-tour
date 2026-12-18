<?php

namespace Database\Seeders;

use App\Models\Client;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([
            SettingSeeder::class,
            StaffSeeder::class,
            PackageTypeSeeder::class,
            DemoTourSeeder::class,
            PartnerSeeder::class,
        ]);
    }
}
