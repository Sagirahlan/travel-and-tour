<?php

namespace Tests\Feature\Api;

use App\Models\Airline;
use App\Models\Hotel;
use App\Models\PackageType;
use App\Models\User;
use Database\Seeders\PackageTypeSeeder;
use Database\Seeders\PartnerSeeder;
use Database\Seeders\SettingSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MobileApiContractTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed([
            SettingSeeder::class,
            PackageTypeSeeder::class,
            PartnerSeeder::class,
        ]);
    }

    private function manager(): User
    {
        return User::factory()->create([
            'role' => 'manager',
            'is_active' => true,
        ]);
    }

    private function agent(): User
    {
        return User::factory()->create([
            'role' => 'agent',
            'is_active' => true,
        ]);
    }

    public function test_mobile_app_can_login_and_restore_its_session(): void
    {
        $manager = $this->manager();

        $login = $this->postJson('/api/auth/login', [
            'email' => $manager->email,
            'password' => 'password',
            'device_name' => 'Steadfast Tech Mobile',
        ]);

        $login->assertOk()
            ->assertJsonPath('user.id', $manager->id)
            ->assertJsonPath('user.role', 'manager')
            ->assertJsonStructure([
                'token',
                'user' => ['id', 'name', 'email', 'phone', 'role', 'is_active', 'last_login_at'],
            ]);

        $this->withHeader('Authorization', 'Bearer '.$login->json('token'))
            ->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('data.id', $manager->id);
    }

    public function test_deactivated_staff_cannot_login_from_the_mobile_app(): void
    {
        $inactive = User::factory()->create([
            'role' => 'agent',
            'is_active' => false,
        ]);

        $this->postJson('/api/auth/login', [
            'email' => $inactive->email,
            'password' => 'password',
        ])->assertForbidden();
    }

    public function test_mobile_catalog_and_partner_endpoints_return_the_expected_shapes(): void
    {
        Sanctum::actingAs($this->manager());

        $package = PackageType::query()->where('code', 'UMR')->firstOrFail();
        $airline = Airline::query()->where('iata_code', 'EK')->firstOrFail();
        $hotel = Hotel::query()->where('name', 'Swissotel Al Maqam')->firstOrFail();

        $package->update([
            'airline_id' => $airline->id,
            'hotel_id' => $hotel->id,
            'trip_type' => 'round_trip',
        ]);

        $this->getJson('/api/package-types')
            ->assertOk()
            ->assertJsonCount(9, 'data')
            ->assertJsonStructure([
                'data' => [[
                    'id', 'code', 'name', 'slug', 'country', 'airline_id', 'airline',
                    'hotel_id', 'hotel', 'trip_type', 'tagline', 'description',
                    'base_price', 'low_season_multiplier', 'high_season_multiplier',
                    'peak_season_multiplier', 'slot_limit', 'slots_taken',
                    'slots_remaining', 'duration_days', 'icon', 'accent_color', 'is_active',
                ]],
            ]);

        $this->getJson('/api/package-types/'.$package->id)
            ->assertOk()
            ->assertJsonPath('data.id', $package->id)
            ->assertJsonPath('data.code', 'UMR')
            ->assertJsonPath('data.airline.id', $airline->id)
            ->assertJsonPath('data.airline.iata_code', 'EK')
            ->assertJsonPath('data.hotel.id', $hotel->id)
            ->assertJsonPath('data.trip_type', 'round_trip');

        $this->getJson('/api/hotels')
            ->assertOk()
            ->assertJsonCount(7, 'data')
            ->assertJsonStructure([
                'data' => [[
                    'id', 'name', 'city', 'country', 'star_rating',
                    'fee_type', 'fee_label', 'fee_amount',
                    'room_types' => [['type', 'label', 'fee_amount']],
                    'contact_phone', 'is_active',
                ]],
            ]);

        $hotel = Hotel::query()->firstOrFail();

        $this->getJson('/api/hotels/'.$hotel->id)
            ->assertOk()
            ->assertJsonPath('data.id', $hotel->id);

        $this->getJson('/api/airlines')
            ->assertOk()
            ->assertJsonCount(7, 'data')
            ->assertJsonStructure([
                'data' => [[
                    'id', 'name', 'iata_code', 'country', 'fee_type', 'fee_label',
                    'fee_amount', 'classes' => [['class', 'label', 'fee_amount']], 'is_active',
                ]],
            ]);

        $airline = Airline::query()->firstOrFail();

        $this->getJson('/api/airlines/'.$airline->id)
            ->assertOk()
            ->assertJsonPath('data.id', $airline->id);
    }

    public function test_inactive_packages_can_be_previewed_by_managers_but_not_agents(): void
    {
        $package = PackageType::query()->where('code', 'UMR')->firstOrFail();
        $package->update(['is_active' => false]);

        Sanctum::actingAs($this->manager());

        $this->getJson('/api/package-types/'.$package->id)
            ->assertOk()
            ->assertJsonPath('data.is_active', false);

        Sanctum::actingAs($this->agent());

        $this->getJson('/api/package-types/'.$package->id)->assertNotFound();
    }

    public function test_managers_can_create_and_update_package_travel_details(): void
    {
        Sanctum::actingAs($this->manager());

        $airline = Airline::query()->where('iata_code', 'EK')->firstOrFail();
        $hotel = Hotel::query()->where('name', 'Rove Downtown')->firstOrFail();

        $created = $this->postJson('/api/package-types', [
            'code' => 'TST',
            'name' => 'Test Escape',
            'country' => 'United Arab Emirates',
            'airline_id' => $airline->id,
            'hotel_id' => $hotel->id,
            'trip_type' => 'round_trip',
            'tagline' => 'A test package',
            'description' => 'Created by the mobile API contract test.',
            'base_price' => 1500000,
            'slot_limit' => 10,
            'duration_days' => 4,
        ]);

        $created->assertCreated()
            ->assertJsonPath('data.airline.id', $airline->id)
            ->assertJsonPath('data.hotel.id', $hotel->id)
            ->assertJsonPath('data.trip_type', 'round_trip');

        $packageId = $created->json('data.id');

        $this->patchJson('/api/package-types/'.$packageId, [
            'airline_id' => null,
            'hotel_id' => null,
            'trip_type' => 'one_way',
        ])->assertOk()
            ->assertJsonPath('data.airline', null)
            ->assertJsonPath('data.hotel', null)
            ->assertJsonPath('data.trip_type', 'one_way');

        $this->assertDatabaseHas('package_types', [
            'id' => $packageId,
            'airline_id' => null,
            'hotel_id' => null,
            'trip_type' => 'one_way',
        ]);
    }

    public function test_mobile_app_can_register_a_client_book_a_package_and_record_a_deposit(): void
    {
        $manager = $this->manager();
        Sanctum::actingAs($manager);

        $clientPayload = [
            'name' => 'Fatima Abubakar',
            'phone' => '+234 806 111 2222',
            'email' => 'fatima@example.com',
            'nin' => 'NIN-88392011',
            'id_type' => 'NIN',
            'id_number' => 'NIN-88392011',
            'date_of_birth' => '1991-04-12',
            'gender' => 'female',
            'address' => '12 Ahmadu Bello Way, Kaduna',
            'next_of_kin_name' => 'Hauwa Abubakar',
            'next_of_kin_phone' => '+234 806 333 4444',
            'next_of_kin_relationship' => 'Sister',
            'next_of_kin_address' => '7 Sultan Road, Kaduna',
            'notes' => null,
        ];

        $client = $this->postJson('/api/clients', $clientPayload);
        $client->assertCreated()
            ->assertJsonPath('data.name', 'Fatima Abubakar')
            ->assertJsonPath('data.nin', 'NIN-88392011')
            ->assertJsonPath('data.next_of_kin.address', '7 Sultan Road, Kaduna')
            ->assertJsonPath('data.booking_count', 0);

        $clientId = $client->json('data.id');

        $this->patchJson('/api/clients/'.$clientId, [
            'next_of_kin_address' => '9 Sultan Close, Kaduna',
        ])->assertOk()
            ->assertJsonPath('data.next_of_kin.address', '9 Sultan Close, Kaduna');

        $this->getJson('/api/clients/check-id?id_number='.urlencode($clientPayload['id_number']))
            ->assertOk()
            ->assertJsonPath('data.exists', true)
            ->assertJsonPath('data.client.id', $clientId);

        $clientShow = $this->getJson('/api/clients/'.$clientId)
            ->assertOk()
            ->assertJsonPath('data.id', $clientId)
            ->assertJsonCount(0, 'data.bookings')
            ->assertJsonCount(0, 'data.documents');

        $qrPayload = $clientShow->json('data.qr_payload');

        $this->postJson('/api/qr/resolve', ['payload' => $qrPayload])
            ->assertOk()
            ->assertJsonPath('type', 'client')
            ->assertJsonPath('data.id', $clientId);

        $this->postJson('/api/qr/resolve', [
            'payload' => 'STEADFAST|CLIENT|'.$clientId.'|forged-signature',
        ])->assertStatus(422);

        $package = PackageType::query()->where('code', 'UMR')->firstOrFail();
        $packageAirline = Airline::query()->where('iata_code', 'EK')->firstOrFail();
        $packageHotel = Hotel::query()->where('name', 'Swissotel Al Maqam')->firstOrFail();
        $package->update([
            'airline_id' => $packageAirline->id,
            'hotel_id' => $packageHotel->id,
            'trip_type' => 'round_trip',
        ]);

        $booking = $this->postJson('/api/bookings', [
            'client_id' => $clientId,
            'package_type_id' => $package->id,
            'travellers_count' => 2,
            'season' => 'regular',
            'departure_date' => '2027-02-14',
            'return_date' => '2027-02-24',
        ]);

        $booking->assertCreated()
            ->assertJsonPath('data.status', 'awaiting_deposit')
            ->assertJsonPath('data.tag_number', null)
            ->assertJsonPath('data.travellers_count', 2)
            ->assertJsonPath('data.total_amount', 7000000)
            ->assertJsonPath('data.minimum_deposit', 2100000)
            ->assertJsonPath('data.deposit_paid', false)
            ->assertJsonPath('data.airline.id', $packageAirline->id)
            ->assertJsonPath('data.airline.iata_code', 'EK')
            ->assertJsonPath('data.hotel.id', $packageHotel->id)
            ->assertJsonPath('data.trip_type', 'round_trip');

        $bookingId = $booking->json('data.id');
        $minimumDeposit = (float) $booking->json('data.minimum_deposit');

        $this->postJson('/api/qr/resolve', [
            'payload' => $booking->json('data.qr_payload'),
        ])->assertOk()
            ->assertJsonPath('type', 'booking')
            ->assertJsonPath('data.id', $bookingId)
            ->assertJsonPath('data.client.id', $clientId);

        $overrideAirline = Airline::query()->where('iata_code', 'QR')->firstOrFail();

        $this->patchJson("/api/bookings/{$bookingId}", [
            'airline_id' => $overrideAirline->id,
            'hotel_id' => null,
            'trip_type' => 'one_way',
        ])->assertOk()
            ->assertJsonPath('data.airline.id', $overrideAirline->id)
            ->assertJsonPath('data.airline.iata_code', 'QR')
            ->assertJsonPath('data.hotel', null)
            ->assertJsonPath('data.trip_type', 'one_way');

        $this->assertDatabaseHas('bookings', [
            'id' => $bookingId,
            'airline_id' => $overrideAirline->id,
            'hotel_id' => null,
            'trip_type' => 'one_way',
        ]);

        $this->postJson("/api/bookings/{$bookingId}/payments", [
            'amount' => $minimumDeposit - 1,
            'method' => 'transfer',
        ])->assertUnprocessable()
            ->assertJsonStructure(['message', 'errors' => ['amount'], 'minimum_deposit']);

        $payment = $this->postJson("/api/bookings/{$bookingId}/payments", [
            'amount' => $minimumDeposit,
            'method' => 'transfer',
            'reference' => 'GTB-90211',
            'paid_at' => '2026-11-20',
        ]);

        $payment->assertCreated()
            ->assertJsonPath('data.type', 'deposit')
            ->assertJsonPath('data.amount', 2100000)
            ->assertJsonPath('booking.status', 'active')
            ->assertJsonPath('booking.deposit_paid', true)
            ->assertJsonStructure([
                'data' => ['id', 'receipt_number', 'type', 'amount', 'method', 'paid_at', 'staff'],
                'booking' => ['id', 'reference', 'tag_number', 'status', 'amount_paid', 'balance'],
                'tag' => ['tag_number', 'qr_payload'],
            ]);

        $paymentId = $payment->json('data.id');

        $this->getJson("/api/bookings/{$bookingId}")
            ->assertOk()
            ->assertJsonPath('data.status', 'active')
            ->assertJsonPath('data.amount_paid', 2100000)
            ->assertJsonPath('data.balance', 4900000)
            ->assertJsonPath('data.airline.iata_code', 'QR')
            ->assertJsonPath('data.hotel', null)
            ->assertJsonPath('data.trip_type', 'one_way')
            ->assertJsonCount(1, 'data.payments')
            ->assertJsonCount(0, 'data.documents');

        $this->getJson('/api/payments?booking_id='.$bookingId)
            ->assertOk()
            ->assertJsonCount(1, 'data');

        $this->getJson("/api/payments/{$paymentId}/receipt")
            ->assertOk()
            ->assertJsonPath('data.receipt_number', $payment->json('data.receipt_number'))
            ->assertJsonPath('data.client.id', $clientId)
            ->assertJsonStructure([
                'data' => [
                    'receipt_number', 'issued_at',
                    'company' => ['name', 'address', 'phone', 'email', 'whatsapp_number'],
                    'client' => ['id', 'name', 'phone'],
                    'booking' => ['reference', 'tag_number', 'package', 'travellers_count', 'total_amount'],
                    'payment', 'staff', 'summary', 'qr_payload', 'share_text', 'whatsapp_url',
                ],
            ]);

        $this->patchJson("/api/bookings/{$bookingId}/travel", [
            'visa_status' => 'submitted',
            'note' => 'Embassy appointment booked.',
        ])->assertOk()
            ->assertJsonPath('data.visa_status', 'submitted')
            ->assertJsonCount(1, 'data.travel_updates');

        $reminder = $this->postJson("/api/bookings/{$bookingId}/reminders", [
            'channel' => 'whatsapp',
            'message' => null,
        ]);

        $reminder->assertCreated()
            ->assertJsonPath('data.channel', 'whatsapp')
            ->assertJsonPath('data.status', 'queued')
            ->assertJsonStructure(['data' => ['id', 'message', 'share_url', 'client', 'booking']]);

        $this->patchJson('/api/reminders/'.$reminder->json('data.id'), ['status' => 'sent'])
            ->assertOk()
            ->assertJsonPath('data.status', 'sent');

        $this->getJson('/api/reminders')
            ->assertOk()
            ->assertJsonCount(1, 'data');
    }

    public function test_mobile_dashboard_reports_audit_logs_staff_and_settings_are_available(): void
    {
        Sanctum::actingAs($this->manager());

        $this->getJson('/api/dashboard')
            ->assertOk()
            ->assertJsonStructure([
                'data' => [
                    'stats' => [
                        'clients_count', 'clients_this_month', 'bookings_count',
                        'active_bookings', 'deposits_collected', 'total_collected',
                        'outstanding_balances', 'refunds_total', 'collected_this_month',
                        'payments_this_month',
                    ],
                    'recent_clients',
                    'recent_payments',
                    'package_breakdown',
                    'collection_series',
                    'settings',
                ],
            ]);

        $this->getJson('/api/reports?from=2026-01-01&to=2026-12-31')
            ->assertOk()
            ->assertJsonStructure([
                'data' => [
                    'range' => ['from', 'to'],
                    'summary' => [
                        'clients', 'bookings', 'travellers', 'contracted', 'collected',
                        'deposits', 'instalments', 'refunds', 'outstanding',
                    ],
                    'by_package',
                    'by_staff',
                    'monthly',
                ],
            ]);

        $this->patchJson('/api/settings', ['company_name' => 'Steadfast Tech Mobile Test'])
            ->assertOk()
            ->assertJsonPath('data.company_name', 'Steadfast Tech Mobile Test');

        $this->getJson('/api/audit-logs')
            ->assertOk()
            ->assertJsonStructure([
                'data' => [['id', 'action', 'description', 'user', 'ip_address', 'created_at']],
            ]);

        $this->getJson('/api/staff')
            ->assertOk()
            ->assertJsonStructure([
                'data' => [['id', 'name', 'email', 'phone', 'role', 'is_active']],
            ]);

        $this->postJson('/api/staff', [
            'name' => 'Tunde Okafor',
            'email' => 'tunde@example.com',
            'phone' => '+234 803 111 2222',
            'role' => 'agent',
            'password' => 'password',
        ])->assertCreated()
            ->assertJsonPath('data.role', 'agent');

        $this->getJson('/api/settings')
            ->assertOk()
            ->assertJsonPath('data.currency', 'NGN')
            ->assertJsonPath('data.deposit_percent', 30);
    }

    public function test_agents_cannot_reach_manager_only_mobile_endpoints(): void
    {
        Sanctum::actingAs($this->agent());

        $this->getJson('/api/staff')->assertForbidden();
        $this->getJson('/api/audit-logs')->assertForbidden();
        $this->patchJson('/api/settings', ['company_name' => 'Nope'])->assertForbidden();

        // Agents still need the catalog and partner directories to create bookings.
        $this->getJson('/api/package-types')->assertOk();
        $this->getJson('/api/hotels')->assertOk();
        $this->getJson('/api/airlines')->assertOk();
    }
}
