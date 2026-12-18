<?php

namespace Database\Seeders;

use App\Models\Airline;
use App\Models\Hotel;
use Illuminate\Database\Seeder;

class PartnerSeeder extends Seeder
{
    public function run(): void
    {
        $hotels = [
            ['name' => 'Swissotel Al Maqam', 'city' => 'Makkah', 'country' => 'Saudi Arabia', 'star_rating' => 5, 'fee_type' => 'per_night', 'fee_amount' => 45000, 'contact_phone' => '+966 12 550 0000'],
            ['name' => 'Anwar Al Madinah Mövenpick', 'city' => 'Madinah', 'country' => 'Saudi Arabia', 'star_rating' => 5, 'fee_type' => 'per_night', 'fee_amount' => 38000, 'contact_phone' => '+966 14 848 0000'],
            ['name' => 'Rove Downtown', 'city' => 'Dubai', 'country' => 'United Arab Emirates', 'star_rating' => 4, 'fee_type' => 'per_night', 'fee_amount' => 22000, 'contact_phone' => '+971 4 561 9999'],
            ['name' => 'Nairobi Serena', 'city' => 'Nairobi', 'country' => 'Kenya', 'star_rating' => 5, 'fee_type' => 'per_night', 'fee_amount' => 31000, 'contact_phone' => '+254 20 284 2000'],
            ['name' => 'Hulhule Island Hotel', 'city' => 'Male', 'country' => 'Maldives', 'star_rating' => 4, 'fee_type' => 'per_night', 'fee_amount' => 40000, 'contact_phone' => '+960 333 5544'],
            ['name' => 'Istanbul Grand Airport Hotel', 'city' => 'Istanbul', 'country' => 'Turkey', 'star_rating' => 4, 'fee_type' => 'per_night', 'fee_amount' => 18000, 'contact_phone' => '+90 212 465 0000'],
            ['name' => 'Golden Sands Resort', 'city' => 'Sharm El Sheikh', 'country' => 'Egypt', 'star_rating' => 4, 'fee_type' => 'per_booking', 'fee_amount' => 75000, 'contact_phone' => '+20 69 360 2000'],
        ];

        foreach ($hotels as $hotel) {
            Hotel::query()->updateOrCreate(['name' => $hotel['name']], $hotel);
        }

        $airlines = [
            ['name' => 'Nigerian Air (charter desk)', 'iata_code' => 'NVC', 'country' => 'Nigeria', 'fee_type' => 'per_passenger', 'fee_amount' => 25000,
                'classes' => [['class' => 'economy', 'fee_amount' => 25000], ['class' => 'premium_economy', 'fee_amount' => null], ['class' => 'business', 'fee_amount' => 55000], ['class' => 'first', 'fee_amount' => null]]],
            ['name' => 'Emirates', 'iata_code' => 'EK', 'country' => 'United Arab Emirates', 'fee_type' => 'per_passenger', 'fee_amount' => 85000,
                'classes' => [['class' => 'economy', 'fee_amount' => 85000], ['class' => 'premium_economy', 'fee_amount' => 115000], ['class' => 'business', 'fee_amount' => 210000], ['class' => 'first', 'fee_amount' => 340000]]],
            ['name' => 'Qatar Airways', 'iata_code' => 'QR', 'country' => 'Qatar', 'fee_type' => 'per_passenger', 'fee_amount' => 78000,
                'classes' => [['class' => 'economy', 'fee_amount' => 78000], ['class' => 'premium_economy', 'fee_amount' => 102000], ['class' => 'business', 'fee_amount' => 195000], ['class' => 'first', 'fee_amount' => null]]],
            ['name' => 'Turkish Airlines', 'iata_code' => 'TK', 'country' => 'Turkey', 'fee_type' => 'per_passenger', 'fee_amount' => 71000,
                'classes' => [['class' => 'economy', 'fee_amount' => 71000], ['class' => 'premium_economy', 'fee_amount' => 94000], ['class' => 'business', 'fee_amount' => 168000], ['class' => 'first', 'fee_amount' => null]]],
            ['name' => 'Ethiopian Airlines', 'iata_code' => 'ET', 'country' => 'Ethiopia', 'fee_type' => 'per_passenger', 'fee_amount' => 62000,
                'classes' => [['class' => 'economy', 'fee_amount' => 62000], ['class' => 'premium_economy', 'fee_amount' => 81000], ['class' => 'business', 'fee_amount' => 132000], ['class' => 'first', 'fee_amount' => null]]],
            ['name' => 'EgyptAir', 'iata_code' => 'MS', 'country' => 'Egypt', 'fee_type' => 'per_passenger', 'fee_amount' => 55000,
                'classes' => [['class' => 'economy', 'fee_amount' => 55000], ['class' => 'premium_economy', 'fee_amount' => 73000], ['class' => 'business', 'fee_amount' => 118000], ['class' => 'first', 'fee_amount' => null]]],
            ['name' => 'Air Peace', 'iata_code' => 'AP', 'country' => 'Nigeria', 'fee_type' => 'per_booking', 'fee_amount' => 145000,
                'classes' => [['class' => 'economy', 'fee_amount' => 145000], ['class' => 'premium_economy', 'fee_amount' => null], ['class' => 'business', 'fee_amount' => 260000], ['class' => 'first', 'fee_amount' => null]]],
        ];

        foreach ($airlines as $airline) {
            Airline::query()->updateOrCreate(['iata_code' => $airline['iata_code']], $airline);
        }
    }
}
