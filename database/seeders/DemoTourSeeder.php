<?php

namespace Database\Seeders;

use App\Models\Booking;
use App\Models\Client;
use App\Models\Document;
use App\Models\PackageType;
use App\Models\Reminder;
use App\Models\TravelUpdate;
use App\Models\User;
use App\Services\AuditLogger;
use App\Services\PaymentService;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class DemoTourSeeder extends Seeder
{
    public function run(): void
    {
        if (Booking::query()->exists()) {
            $this->command?->info('Demo bookings already exist - skipping DemoTourSeeder.');

            return;
        }

        $payments = app(PaymentService::class);
        $audit = app(AuditLogger::class);

        DB::transaction(function () use ($payments, $audit) {
            $now = CarbonImmutable::now();

            $manager = User::query()->where('email', 'manager@steadfasttech.test')->firstOrFail();
            $agent = User::query()->where('email', 'agent@steadfasttech.test')->firstOrFail();

            $umrah = PackageType::query()->where('code', 'UMR')->firstOrFail();
            $hajj = PackageType::query()->where('code', 'HAJ')->firstOrFail();
            $safari = PackageType::query()->where('code', 'SAF')->firstOrFail();
            $honeymoon = PackageType::query()->where('code', 'HON')->firstOrFail();
            $holiday = PackageType::query()->where('code', 'HOL')->firstOrFail();
            $corporate = PackageType::query()->where('code', 'COR')->firstOrFail();

            $clientRows = [
                [
                    'name' => 'Fatima Abubakar',
                    'phone' => '+234 806 111 2222',
                    'email' => 'fatima@example.com',
                    'id_type' => 'NIN',
                    'id_number' => 'NIN-88392011',
                    'date_of_birth' => '1991-04-12',
                    'gender' => 'female',
                    'address' => '12 Ahmadu Bello Way, Kaduna',
                    'next_of_kin_name' => 'Hauwa Abubakar',
                    'next_of_kin_phone' => '+234 806 333 4444',
                    'next_of_kin_relationship' => 'Sister',
                    'staff_id' => $agent->id,
                ],
                [
                    'name' => 'Ibrahim Musa',
                    'phone' => '+234 803 222 3333',
                    'email' => 'ibrahim@example.com',
                    'id_type' => 'passport',
                    'id_number' => 'A09876543',
                    'date_of_birth' => '1985-09-03',
                    'gender' => 'male',
                    'address' => '7 Marina Road, Kano',
                    'next_of_kin_name' => 'Maryam Musa',
                    'next_of_kin_phone' => '+234 803 444 5555',
                    'next_of_kin_relationship' => 'Wife',
                    'staff_id' => $manager->id,
                ],
                [
                    'name' => 'Chidinma Okafor',
                    'phone' => '+234 807 333 4444',
                    'email' => 'chidinma@example.com',
                    'id_type' => 'NIN',
                    'id_number' => 'NIN-77221190',
                    'date_of_birth' => '1993-01-22',
                    'gender' => 'female',
                    'address' => '18 Awolowo Road, Ikoyi, Lagos',
                    'next_of_kin_name' => 'Obinna Okafor',
                    'next_of_kin_phone' => '+234 807 555 6666',
                    'next_of_kin_relationship' => 'Brother',
                    'staff_id' => $agent->id,
                ],
                [
                    'name' => 'Aisha Bello',
                    'phone' => '+234 809 444 5555',
                    'email' => 'aisha@example.com',
                    'id_type' => 'drivers_license',
                    'id_number' => 'DL-LAG-445521',
                    'date_of_birth' => '1990-06-15',
                    'gender' => 'female',
                    'address' => '3 Gwarinpa Estate, Abuja',
                    'next_of_kin_name' => 'Sani Bello',
                    'next_of_kin_phone' => '+234 809 666 7777',
                    'next_of_kin_relationship' => 'Husband',
                    'staff_id' => $agent->id,
                ],
                [
                    'name' => 'Emeka Nwosu',
                    'phone' => '+234 802 555 6666',
                    'email' => 'emeka@example.com',
                    'id_type' => 'NIN',
                    'id_number' => 'NIN-66112233',
                    'date_of_birth' => '1988-11-08',
                    'gender' => 'male',
                    'address' => '22 Aba Road, Port Harcourt',
                    'next_of_kin_name' => 'Ada Nwosu',
                    'next_of_kin_phone' => '+234 802 777 8888',
                    'next_of_kin_relationship' => 'Wife',
                    'staff_id' => $manager->id,
                ],
                [
                    'name' => 'Ngozi Adeyemi',
                    'phone' => '+234 805 666 7777',
                    'email' => 'ngozi@example.com',
                    'id_type' => 'passport',
                    'id_number' => 'B11223344',
                    'date_of_birth' => '1987-03-30',
                    'gender' => 'female',
                    'address' => '5 Bodija Estate, Ibadan',
                    'next_of_kin_name' => 'Tayo Adeyemi',
                    'next_of_kin_phone' => '+234 805 888 9999',
                    'next_of_kin_relationship' => 'Husband',
                    'staff_id' => $agent->id,
                ],
                [
                    'name' => 'Yusuf Ibrahim',
                    'phone' => '+234 806 777 8888',
                    'email' => 'yusuf@example.com',
                    'id_type' => 'NIN',
                    'id_number' => 'NIN-55443322',
                    'date_of_birth' => '1979-12-19',
                    'gender' => 'male',
                    'address' => '9 Sultan Road, Sokoto',
                    'next_of_kin_name' => 'Hafsat Ibrahim',
                    'next_of_kin_phone' => '+234 806 999 0000',
                    'next_of_kin_relationship' => 'Wife',
                    'staff_id' => $agent->id,
                ],
                [
                    'name' => 'Blessing Eze',
                    'phone' => '+234 808 888 9999',
                    'email' => 'blessing@example.com',
                    'id_type' => 'NIN',
                    'id_number' => 'NIN-44332211',
                    'date_of_birth' => '1995-08-05',
                    'gender' => 'female',
                    'address' => '14 Ogui Road, Enugu',
                    'next_of_kin_name' => 'Chuka Eze',
                    'next_of_kin_phone' => '+234 808 000 1111',
                    'next_of_kin_relationship' => 'Brother',
                    'staff_id' => $agent->id,
                ],
                [
                    'name' => 'Kelechi Obi',
                    'phone' => '+234 810 999 0000',
                    'email' => 'kelechi@example.com',
                    'id_type' => 'drivers_license',
                    'id_number' => 'DL-ABJ-778899',
                    'date_of_birth' => '1992-02-14',
                    'gender' => 'male',
                    'address' => '6 Wuse II, Abuja',
                    'next_of_kin_name' => 'Amaka Obi',
                    'next_of_kin_phone' => '+234 810 111 2222',
                    'next_of_kin_relationship' => 'Sister',
                    'staff_id' => $agent->id,
                ],
                [
                    'name' => 'Halima Sani',
                    'phone' => '+234 811 000 1111',
                    'email' => 'halima@example.com',
                    'id_type' => 'passport',
                    'id_number' => 'C55667788',
                    'date_of_birth' => '1996-05-25',
                    'gender' => 'female',
                    'address' => '20 ABU Road, Zaria',
                    'next_of_kin_name' => 'Musa Sani',
                    'next_of_kin_phone' => '+234 811 222 3333',
                    'next_of_kin_relationship' => 'Father',
                    'staff_id' => $manager->id,
                ],
            ];

            $clients = [];

            foreach ($clientRows as $row) {
                $client = Client::query()->updateOrCreate(
                    ['id_number' => $row['id_number']],
                    $row,
                );

                $clients[$client->name] = $client;

                $audit->log(
                    'client.created',
                    'Client '.$client->name.' was created.',
                    $client,
                    ['id_number' => $client->id_number, 'phone' => $client->phone],
                    $client->staff,
                );
            }

            $fatima = $clients['Fatima Abubakar'];
            $ibrahim = $clients['Ibrahim Musa'];
            $chidinma = $clients['Chidinma Okafor'];
            $aisha = $clients['Aisha Bello'];
            $emeka = $clients['Emeka Nwosu'];
            $ngozi = $clients['Ngozi Adeyemi'];
            $yusuf = $clients['Yusuf Ibrahim'];
            $blessing = $clients['Blessing Eze'];
            $kelechi = $clients['Kelechi Obi'];
            $halima = $clients['Halima Sani'];

            $makeBooking = function (array $attributes, CarbonImmutable $createdAt): Booking {
                $attributes['reference'] = 'TMP-'.uniqid();

                $booking = Booking::create($attributes);

                $booking->timestamps = false;
                $booking->forceFill([
                    'reference' => sprintf('VD-%s-%04d', $createdAt->format('y'), $booking->id),
                    'created_at' => $createdAt,
                    'updated_at' => $createdAt,
                ])->save();
                $booking->timestamps = true;

                return $booking;
            };

            $recordPayment = function (
                Booking $booking,
                float $amount,
                string $method,
                ?string $reference,
                CarbonImmutable $paidAt,
                ?User $actor = null,
                ?string $notes = null,
            ) use ($payments) {
                return $payments->record($booking, [
                    'amount' => $amount,
                    'method' => $method,
                    'reference' => $reference,
                    'paid_at' => $paidAt,
                    'notes' => $notes,
                ], $actor);
            };

            $addTravelUpdate = function (
                Booking $booking,
                string $type,
                string $status,
                string $notes,
                CarbonImmutable $at,
                User $user,
            ) {
                $update = TravelUpdate::create([
                    'booking_id' => $booking->id,
                    'type' => $type,
                    'status' => $status,
                    'notes' => $notes,
                    'updated_by' => $user->id,
                ]);

                $update->timestamps = false;
                $update->forceFill(['created_at' => $at, 'updated_at' => $at])->save();

                return $update;
            };

            $addReminder = function (
                Client $client,
                ?Booking $booking,
                string $channel,
                string $message,
                string $status,
                ?CarbonImmutable $sentAt,
                CarbonImmutable $createdAt,
                User $user,
            ) {
                $reminder = Reminder::create([
                    'client_id' => $client->id,
                    'booking_id' => $booking?->id,
                    'created_by' => $user->id,
                    'channel' => $channel,
                    'message' => $message,
                    'status' => $status,
                    'sent_at' => $sentAt,
                ]);

                $reminder->timestamps = false;
                $reminder->forceFill(['created_at' => $createdAt, 'updated_at' => $createdAt])->save();

                return $reminder;
            };

            $fatimaBooking = $makeBooking([
                'client_id' => $fatima->id,
                'package_type_id' => $umrah->id,
                'staff_id' => $agent->id,
                'travellers_count' => 2,
                'per_person_price' => $umrah->priceForSeason('regular'),
                'season' => 'regular',
                'season_multiplier' => 1.00,
                'total_amount' => round($umrah->priceForSeason('regular') * 2, 2),
                'amount_paid' => 0,
                'status' => 'awaiting_deposit',
                'departure_date' => '2027-02-14',
                'return_date' => '2027-02-24',
                'notes' => 'Window seats requested on the outbound flight.',
            ], $now->subMonths(5)->subDay());

            $recordPayment($fatimaBooking, 2100000, 'transfer', 'GTB-90211', $now->subMonths(5)->setTime(10, 10), $agent, 'Initial deposit');
            $recordPayment($fatimaBooking, 1000000, 'pos', 'POS-7712', $now->subMonths(3)->setTime(14, 30), $agent, 'Second instalment');
            $fatimaBooking->refresh();

            $fatimaBooking->forceFill([
                'visa_status' => 'submitted',
                'flight_status' => 'booked',
                'hotel_status' => 'confirmed',
            ])->save();

            $addTravelUpdate($fatimaBooking, 'visa', 'submitted', 'Documents submitted to the embassy.', $now->subMonths(4)->setTime(9, 0), $agent);
            $addTravelUpdate($fatimaBooking, 'flight', 'booked', 'Outbound and return flights confirmed.', $now->subMonths(3)->setTime(12, 0), $agent);
            $addTravelUpdate($fatimaBooking, 'hotel', 'confirmed', 'Hotel is a five-minute walk from the Haram.', $now->subMonths(2)->setTime(16, 0), $agent);

            $ibrahimBooking = $makeBooking([
                'client_id' => $ibrahim->id,
                'package_type_id' => $hajj->id,
                'staff_id' => $manager->id,
                'travellers_count' => 1,
                'per_person_price' => $hajj->priceForSeason('regular'),
                'season' => 'regular',
                'season_multiplier' => 1.00,
                'total_amount' => $hajj->priceForSeason('regular'),
                'amount_paid' => 0,
                'status' => 'awaiting_deposit',
                'departure_date' => '2027-05-01',
                'return_date' => '2027-05-22',
            ], $now->subMonths(4)->subDay());

            $recordPayment($ibrahimBooking, 2040000, 'transfer', 'UBA-11882', $now->subMonths(4)->setTime(9, 0), $manager, 'Hajj deposit');
            $recordPayment($ibrahimBooking, 2000000, 'card', 'CARD-5521', $now->subMonths(3)->setTime(11, 0), $manager, 'Second instalment');
            $recordPayment($ibrahimBooking, 2760000, 'transfer', 'ZEN-90114', $now->subMonths(2)->setTime(15, 0), $manager, 'Final balance');
            $ibrahimBooking->refresh();

            $chidinmaBooking = $makeBooking([
                'client_id' => $chidinma->id,
                'package_type_id' => $safari->id,
                'staff_id' => $agent->id,
                'travellers_count' => 3,
                'per_person_price' => $safari->priceForSeason('high'),
                'season' => 'high',
                'season_multiplier' => $safari->multiplierForSeason('high'),
                'total_amount' => round($safari->priceForSeason('high') * 3, 2),
                'amount_paid' => 0,
                'status' => 'awaiting_deposit',
                'departure_date' => '2027-03-10',
                'return_date' => '2027-03-17',
                'notes' => 'Family of three; one vegetarian traveller.',
            ], $now->subMonths(4)->subDay());

            $recordPayment($chidinmaBooking, 2646000, 'transfer', 'GTB-44571', $now->subMonths(4)->setTime(13, 15), $agent, 'Safari deposit');
            $recordPayment($chidinmaBooking, 1500000, 'ussd', 'USSD-8831', $now->subMonths(2)->setTime(10, 45), $agent, 'Instalment');
            $chidinmaBooking->refresh();

            $chidinmaBooking->forceFill([
                'visa_status' => 'approved',
                'flight_status' => 'booked',
                'hotel_status' => 'reserved',
            ])->save();

            $addTravelUpdate($chidinmaBooking, 'visa', 'approved', 'Kenya visa approved for all travellers.', $now->subMonths(3)->setTime(10, 0), $agent);
            $addTravelUpdate($chidinmaBooking, 'flight', 'booked', 'Nairobi flights booked.', $now->subMonths(2)->setTime(11, 0), $agent);
            $addTravelUpdate($chidinmaBooking, 'hotel', 'reserved', 'Lodge reserved pending final payment.', $now->subMonths(2)->setTime(15, 0), $agent);

            $aishaBooking = $makeBooking([
                'client_id' => $aisha->id,
                'package_type_id' => $honeymoon->id,
                'staff_id' => $agent->id,
                'travellers_count' => 2,
                'per_person_price' => $honeymoon->priceForSeason('regular'),
                'season' => 'regular',
                'season_multiplier' => 1.00,
                'total_amount' => round($honeymoon->priceForSeason('regular') * 2, 2),
                'amount_paid' => 0,
                'status' => 'awaiting_deposit',
                'departure_date' => '2027-04-05',
                'return_date' => '2027-04-11',
                'notes' => 'Awaiting deposit before the resort releases the suite.',
            ], $now->subWeeks(2));

            $emekaBooking = $makeBooking([
                'client_id' => $emeka->id,
                'package_type_id' => $holiday->id,
                'staff_id' => $manager->id,
                'travellers_count' => 2,
                'per_person_price' => $holiday->priceForSeason('regular'),
                'season' => 'regular',
                'season_multiplier' => 1.00,
                'total_amount' => round($holiday->priceForSeason('regular') * 2, 2),
                'amount_paid' => 0,
                'status' => 'awaiting_deposit',
                'departure_date' => '2027-01-15',
                'return_date' => '2027-01-20',
            ], $now->subMonths(5)->subDay());

            $recordPayment($emekaBooking, 750000, 'cash', 'CASH-0041', $now->subMonths(5)->setTime(12, 0), $manager, 'Deposit paid at the office');
            $emekaBooking->refresh();

            $payments->cancel($emekaBooking, [
                'reason' => 'Client withdrew after a change in travel plans.',
                'refund_amount' => 250000,
                'method' => 'transfer',
                'reference' => 'REF-001',
                'paid_at' => $now->subMonths(4)->setTime(10, 0),
            ], $manager);

            $emekaBooking->refresh();

            $ngoziBooking = $makeBooking([
                'client_id' => $ngozi->id,
                'package_type_id' => $corporate->id,
                'staff_id' => $agent->id,
                'travellers_count' => 5,
                'per_person_price' => $corporate->priceForSeason('regular'),
                'season' => 'regular',
                'season_multiplier' => 1.00,
                'total_amount' => round($corporate->priceForSeason('regular') * 5, 2),
                'amount_paid' => 0,
                'status' => 'awaiting_deposit',
                'departure_date' => '2027-01-08',
                'return_date' => '2027-01-11',
                'notes' => 'Executive team retreat; invoices to be addressed to the company.',
            ], $now->subMonths(2)->subDay());

            $recordPayment($ngoziBooking, 1425000, 'transfer', 'GTB-67220', $now->subMonths(2)->setTime(9, 30), $agent, 'Corporate deposit');
            $recordPayment($ngoziBooking, 1000000, 'pos', 'POS-2210', $now->subMonths(1)->setTime(14, 0), $agent, 'Instalment');
            $ngoziBooking->refresh();

            $ngoziBooking->forceFill(['visa_status' => 'submitted'])->save();
            $addTravelUpdate($ngoziBooking, 'visa', 'submitted', 'Group visa application submitted.', $now->subMonths(1)->setTime(10, 0), $agent);

            $yusufBooking = $makeBooking([
                'client_id' => $yusuf->id,
                'package_type_id' => $umrah->id,
                'staff_id' => $agent->id,
                'travellers_count' => 1,
                'per_person_price' => $umrah->priceForSeason('low'),
                'season' => 'low',
                'season_multiplier' => $umrah->multiplierForSeason('low'),
                'total_amount' => $umrah->priceForSeason('low'),
                'amount_paid' => 0,
                'status' => 'awaiting_deposit',
                'departure_date' => '2027-02-01',
                'return_date' => '2027-02-11',
            ], $now->subMonths(3)->subDay());

            $recordPayment($yusufBooking, 945000, 'cash', 'CASH-0088', $now->subMonths(3)->setTime(9, 15), $agent, 'Umrah deposit');
            $recordPayment($yusufBooking, 2205000, 'transfer', 'UBA-55019', $now->subMonths(2)->setTime(13, 45), $agent, 'Full balance');
            $yusufBooking->refresh();

            $blessingBooking = $makeBooking([
                'client_id' => $blessing->id,
                'package_type_id' => $safari->id,
                'staff_id' => $agent->id,
                'travellers_count' => 2,
                'per_person_price' => $safari->priceForSeason('regular'),
                'season' => 'regular',
                'season_multiplier' => 1.00,
                'total_amount' => round($safari->priceForSeason('regular') * 2, 2),
                'amount_paid' => 0,
                'status' => 'awaiting_deposit',
                'departure_date' => '2027-06-12',
                'return_date' => '2027-06-19',
            ], $now->subMonths(3)->subDay());

            $recordPayment($blessingBooking, 1470000, 'transfer', 'ZEN-77410', $now->subMonths(3)->setTime(11, 20), $agent, 'Safari deposit');
            $recordPayment($blessingBooking, 1000000, 'card', 'CARD-1198', $now->subMonths(1)->setTime(16, 10), $agent, 'Instalment');
            $blessingBooking->refresh();

            $kelechiBooking = $makeBooking([
                'client_id' => $kelechi->id,
                'package_type_id' => $holiday->id,
                'staff_id' => $agent->id,
                'travellers_count' => 3,
                'per_person_price' => $holiday->priceForSeason('high'),
                'season' => 'high',
                'season_multiplier' => $holiday->multiplierForSeason('high'),
                'total_amount' => round($holiday->priceForSeason('high') * 3, 2),
                'amount_paid' => 0,
                'status' => 'awaiting_deposit',
                'departure_date' => '2027-07-20',
                'return_date' => '2027-07-25',
                'notes' => 'Waiting for the client to confirm the deposit date.',
            ], $now->subWeeks(1));

            $halimaBooking = $makeBooking([
                'client_id' => $halima->id,
                'package_type_id' => $honeymoon->id,
                'staff_id' => $manager->id,
                'travellers_count' => 2,
                'per_person_price' => $honeymoon->priceForSeason('peak'),
                'season' => 'peak',
                'season_multiplier' => $honeymoon->multiplierForSeason('peak'),
                'total_amount' => round($honeymoon->priceForSeason('peak') * 2, 2),
                'amount_paid' => 0,
                'status' => 'awaiting_deposit',
                'departure_date' => '2027-08-14',
                'return_date' => '2027-08-20',
                'notes' => 'Peak season honeymoon; suite upgrade requested.',
            ], $now->subMonths(1)->subDay());

            $recordPayment($halimaBooking, 1609500, 'transfer', 'GTB-99801', $now->subMonths(1)->setTime(10, 30), $manager, 'Honeymoon deposit');
            $halimaBooking->refresh();

            $allBookings = Booking::query()->with(['client', 'packageType'])->get();

            foreach ($allBookings as $booking) {
                $audit->log(
                    'booking.created',
                    'Booking '.$booking->reference.' created for '.$booking->packageType->name.'.',
                    $booking,
                    [
                        'booking_id' => $booking->id,
                        'client_id' => $booking->client_id,
                        'package_type_id' => $booking->package_type_id,
                        'total_amount' => (float) $booking->total_amount,
                    ],
                    $booking->staff ?? $agent,
                );
            }

            $addReminder(
                $fatima,
                $fatimaBooking,
                'whatsapp',
                'Dear Fatima, your Steadfast Tech balance of ₦3,900,000.00 for Umrah (UMR-26-0001) is due. Kindly contact us to complete payment. Thank you.',
                'queued',
                null,
                $now->subDays(2),
                $agent,
            );

            $addReminder(
                $chidinma,
                $chidinmaBooking,
                'sms',
                'Dear Chidinma, your Steadfast Tech balance of ₦4,674,000.00 for Safari (SAF-26-0001) is due. Kindly contact us to complete payment. Thank you.',
                'sent',
                $now->subDay(),
                $now->subDays(3),
                $agent,
            );

            $addReminder(
                $halima,
                $halimaBooking,
                'whatsapp',
                'Dear Halima, your Steadfast Tech balance of ₦3,755,500.00 for Honeymoon (HON-26-0001) is due. Kindly contact us to complete payment. Thank you.',
                'queued',
                null,
                $now->subHours(6),
                $manager,
            );

            $passportPath = 'documents/'.$fatima->id.'/fatima-passport.pdf';
            Storage::disk('local')->put($passportPath, "%PDF-1.4\n% Steadfast Tech demo passport placeholder\n");

            Document::query()->updateOrCreate(
                ['client_id' => $fatima->id, 'original_name' => 'fatima-passport.pdf'],
                [
                    'booking_id' => $fatimaBooking->id,
                    'uploaded_by' => $agent->id,
                    'type' => 'passport',
                    'disk' => 'local',
                    'path' => $passportPath,
                    'mime_type' => 'application/pdf',
                    'size' => Storage::disk('local')->size($passportPath),
                ],
            );

            $photoPath = 'documents/'.$aisha->id.'/aisha-photo.jpg';
            Storage::disk('local')->put($photoPath, 'Steadfast Tech demo passport photograph placeholder');

            Document::query()->updateOrCreate(
                ['client_id' => $aisha->id, 'original_name' => 'aisha-photo.jpg'],
                [
                    'booking_id' => $aishaBooking->id,
                    'uploaded_by' => $agent->id,
                    'type' => 'photo',
                    'disk' => 'local',
                    'path' => $photoPath,
                    'mime_type' => 'image/jpeg',
                    'size' => Storage::disk('local')->size($photoPath),
                ],
            );
        });
    }
}
