<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class WebPagesTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_are_redirected_from_web_operations_pages(): void
    {
        foreach ([
            '/clients',
            '/bookings',
            '/bookings/new',
            '/packages',
            '/partners',
            '/reminders',
            '/reports',
            '/staff',
            '/audit',
            '/settings/agency',
        ] as $path) {
            $this->get($path)->assertRedirect('/login');
        }
    }

    public function test_authenticated_staff_can_visit_all_mirrored_web_pages(): void
    {
        $user = User::factory()->create([
            'role' => 'manager',
            'is_active' => true,
        ]);
        $this->actingAs($user);

        foreach ([
            '/dashboard',
            '/clients',
            '/bookings',
            '/bookings/new',
            '/packages',
            '/partners',
            '/reminders',
            '/reports',
            '/staff',
            '/audit',
            '/settings/agency',
        ] as $path) {
            $this->get($path)->assertOk();
        }
    }
}
