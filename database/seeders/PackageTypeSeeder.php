<?php

namespace Database\Seeders;

use App\Models\PackageType;
use Illuminate\Database\Seeder;

class PackageTypeSeeder extends Seeder
{
    public function run(): void
    {
        $packages = [
            ['code' => 'UMR', 'name' => 'Umrah', 'slug' => 'umrah', 'country' => 'Saudi Arabia',
                'tagline' => 'A sacred journey, handled with care',
                'description' => 'Return flights, visa, hotels near the Haram and guided ziyarah.',
                'base_price' => 3500000, 'low_season_multiplier' => 0.90, 'high_season_multiplier' => 1.15,
                'peak_season_multiplier' => 1.30, 'slot_limit' => 40, 'duration_days' => 10,
                'icon' => 'moon', 'accent_color' => '#0F6B5C', 'sort_order' => 1],
            ['code' => 'HAJ', 'name' => 'Hajj', 'slug' => 'hajj', 'country' => 'Saudi Arabia',
                'tagline' => 'Answer the call with confidence',
                'description' => 'Flights, Hajj visa, Mina tents, meals and scholar-led guidance.',
                'base_price' => 6800000, 'low_season_multiplier' => 0.92, 'high_season_multiplier' => 1.20,
                'peak_season_multiplier' => 1.35, 'slot_limit' => 30, 'duration_days' => 21,
                'icon' => 'landmark', 'accent_color' => '#B7791F', 'sort_order' => 2],
            ['code' => 'SAF', 'name' => 'Safari', 'slug' => 'safari', 'country' => 'Kenya',
                'tagline' => 'Wild Africa, thoughtfully curated',
                'description' => 'Return flights, lodge stays, game drives and park fees.',
                'base_price' => 2450000, 'low_season_multiplier' => 0.95, 'high_season_multiplier' => 1.20,
                'peak_season_multiplier' => 1.35, 'slot_limit' => 20, 'duration_days' => 7,
                'icon' => 'paw-print', 'accent_color' => '#C05621', 'sort_order' => 3],
            ['code' => 'HON', 'name' => 'Honeymoon', 'slug' => 'honeymoon', 'country' => 'Maldives',
                'tagline' => 'Begin forever somewhere beautiful',
                'description' => 'Return flights, beachfront suite, private transfers and a candlelit dinner.',
                'base_price' => 1850000, 'low_season_multiplier' => 0.90, 'high_season_multiplier' => 1.25,
                'peak_season_multiplier' => 1.45, 'slot_limit' => 16, 'duration_days' => 6,
                'icon' => 'heart', 'accent_color' => '#B83280', 'sort_order' => 4],
            ['code' => 'HOL', 'name' => 'Holiday', 'slug' => 'holiday', 'country' => 'United Arab Emirates',
                'tagline' => 'A clean break, fully planned',
                'description' => 'Flights, hotel, airport transfers and curated experiences.',
                'base_price' => 1250000, 'low_season_multiplier' => 0.85, 'high_season_multiplier' => 1.20,
                'peak_season_multiplier' => 1.40, 'slot_limit' => 50, 'duration_days' => 5,
                'icon' => 'sun', 'accent_color' => '#2B6CB0', 'sort_order' => 5],
            ['code' => 'COR', 'name' => 'Corporate', 'slug' => 'corporate', 'country' => 'Nigeria',
                'tagline' => 'Travel that works as hard as you do',
                'description' => 'Group flights, business hotels, ground transport and 24/7 support.',
                'base_price' => 950000, 'low_season_multiplier' => 0.90, 'high_season_multiplier' => 1.15,
                'peak_season_multiplier' => 1.25, 'slot_limit' => 60, 'duration_days' => 3,
                'icon' => 'briefcase', 'accent_color' => '#4A5568', 'sort_order' => 6],
            ['code' => 'DXB', 'name' => 'Dubai Explorer', 'slug' => 'dubai-explorer', 'country' => 'United Arab Emirates',
                'tagline' => 'Skyscrapers, souks and desert gold',
                'description' => 'Visa, return flights, Burj Khalifa, desert safari and dhow cruise dinner.',
                'base_price' => 2150000, 'low_season_multiplier' => 0.88, 'high_season_multiplier' => 1.18,
                'peak_season_multiplier' => 1.38, 'slot_limit' => 35, 'duration_days' => 6,
                'icon' => 'plane', 'accent_color' => '#805AD5', 'sort_order' => 7],
            ['code' => 'TUR', 'name' => 'Turkey Discovery', 'slug' => 'turkey-discovery', 'country' => 'Turkey',
                'tagline' => 'Istanbul charm to Cappadocia skies',
                'description' => 'Istanbul old city, Bosphorus cruise, hot-air balloon over Cappadocia.',
                'base_price' => 2950000, 'low_season_multiplier' => 0.90, 'high_season_multiplier' => 1.18,
                'peak_season_multiplier' => 1.35, 'slot_limit' => 25, 'duration_days' => 8,
                'icon' => 'mountain', 'accent_color' => '#DD6B20', 'sort_order' => 8],
            ['code' => 'EGY', 'name' => 'Cairo & Nile', 'slug' => 'cairo-nile', 'country' => 'Egypt',
                'tagline' => 'Walk through five thousand years',
                'description' => 'Pyramids of Giza, Egyptian Museum, Nile cruise and Khan el-Khalili bazaar.',
                'base_price' => 2450000, 'low_season_multiplier' => 0.90, 'high_season_multiplier' => 1.20,
                'peak_season_multiplier' => 1.35, 'slot_limit' => 28, 'duration_days' => 7,
                'icon' => 'ship', 'accent_color' => '#D69E2E', 'sort_order' => 9],
        ];

        foreach ($packages as $package) {
            PackageType::query()->updateOrCreate(
                ['slug' => $package['slug']],
                [...$package, 'is_active' => true],
            );
        }
    }
}
