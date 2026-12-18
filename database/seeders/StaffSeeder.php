<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class StaffSeeder extends Seeder
{
    /**
     * Sample accounts for testing the mobile app (APK) — one per role.
     */
    public function run(): void
    {
        $staff = [
            [
                'name' => 'Steadfast Tech Admin',
                'email' => 'admin@steadfasttech.test',
                'phone' => '+234 803 000 0000',
                'role' => 'admin',
                'password' => 'Admin@Voya2026',
            ],
            [
                'name' => 'Amina Bello',
                'email' => 'manager@steadfasttech.test',
                'phone' => '+234 803 000 0001',
                'role' => 'manager',
                'password' => 'Manager@Voya2026',
            ],
            [
                'name' => 'Tunde Okafor',
                'email' => 'agent@steadfasttech.test',
                'phone' => '+234 803 000 0002',
                'role' => 'agent',
                'password' => 'Agent@Voya2026',
            ],
            [
                'name' => 'Zainab Yusuf',
                'email' => 'accountant@steadfasttech.test',
                'phone' => '+234 803 000 0003',
                'role' => 'accountant',
                'password' => 'Accountant@Voya2026',
            ],
        ];

        foreach ($staff as $member) {
            User::query()->updateOrCreate(
                ['email' => $member['email']],
                [
                    'name' => $member['name'],
                    'phone' => $member['phone'],
                    'role' => $member['role'],
                    'password' => Hash::make($member['password']),
                    'is_active' => true,
                    'email_verified_at' => now(),
                ],
            );
        }
    }
}
