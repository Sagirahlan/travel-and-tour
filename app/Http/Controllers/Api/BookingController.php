<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\Booking\CancelBookingRequest;
use App\Http\Requests\Api\Booking\RecordPaymentRequest;
use App\Http\Requests\Api\Booking\RefundBookingRequest;
use App\Http\Requests\Api\Booking\StoreBookingRequest;
use App\Http\Requests\Api\Booking\UpdateBookingRequest;
use App\Http\Requests\Api\Booking\UpdateTravelRequest;
use App\Http\Resources\BookingResource;
use App\Http\Resources\PaymentResource;
use App\Models\Airline;
use App\Models\Booking;
use App\Models\Hotel;
use App\Models\PackageType;
use App\Models\TravelUpdate;
use App\Services\AuditLogger;
use App\Services\PaymentService;
use App\Services\StaffNotifier;
use App\Services\TagService;
use App\Support\Money;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class BookingController extends Controller
{
    public function __construct(
        private readonly PaymentService $paymentService,
        private readonly TagService $tagService,
        private readonly AuditLogger $auditLogger,
        private readonly StaffNotifier $notifier,
    ) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $query = Booking::query()
            ->with([
                'client.staff',
                'client.latestBooking.packageType.airline',
                'client.latestBooking.packageType.hotel',
                'client.latestBooking.airline',
                'client.latestBooking.hotel',
                'client.bookings:id,client_id,status,total_amount,amount_paid,created_at',
                'packageType.airline',
                'packageType.hotel',
                'airline',
                'hotel',
                'staff',
            ])
            ->search($request->query('search'));

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        if ($packageId = $request->query('package_id')) {
            $query->where('package_type_id', $packageId);
        }

        if ($clientId = $request->query('client_id')) {
            $query->where('client_id', $clientId);
        }

        return BookingResource::collection(
            $query->latest()->paginate(15)->withQueryString()
        );
    }

    public function store(StoreBookingRequest $request): JsonResponse
    {
        $data = $request->validated();
        $package = PackageType::query()->findOrFail($data['package_type_id']);

        if (! $package->is_active) {
            throw ValidationException::withMessages([
                'package_type_id' => ['This package is not currently available.'],
            ]);
        }

        $travellers = (int) $data['travellers_count'];
        $remaining = $package->slotsRemaining();

        if ($travellers > $remaining) {
            throw ValidationException::withMessages([
                'travellers_count' => ["Only {$remaining} slot(s) remain for {$package->name}."],
            ]);
        }

        $season = $data['season'] ?? 'regular';
        $perPerson = isset($data['per_person_price']) && $data['per_person_price'] !== null
            ? Money::round($data['per_person_price'])
            : $package->priceForSeason($season);

        // Package travel details are defaults; an explicit null clears them per booking.
        $airlineId = array_key_exists('airline_id', $data) ? $data['airline_id'] : $package->airline_id;
        $hotelId = array_key_exists('hotel_id', $data) ? $data['hotel_id'] : $package->hotel_id;
        $tripType = array_key_exists('trip_type', $data) ? $data['trip_type'] : $package->trip_type;

        $subtotal = Money::round($perPerson * $travellers);
        $extras = $this->extrasFor(
            $airlineId ? Airline::query()->find($airlineId) : null,
            $data['cabin_class'] ?? null,
            $hotelId ? Hotel::query()->find($hotelId) : null,
            $data['room_type'] ?? null,
            $subtotal,
            $travellers,
            $this->nightsFor($data['departure_date'] ?? null, $data['return_date'] ?? null, $package),
        );
        $total = Money::round($subtotal + $extras);

        $booking = DB::transaction(function () use ($request, $data, $package, $travellers, $season, $perPerson, $total, $airlineId, $hotelId, $tripType) {
            $booking = Booking::create([
                'client_id' => $data['client_id'],
                'package_type_id' => $package->id,
                'airline_id' => $airlineId,
                'hotel_id' => $hotelId,
                'trip_type' => $tripType,
                'cabin_class' => $data['cabin_class'] ?? null,
                'room_type' => $data['room_type'] ?? null,
                'staff_id' => $request->user()->id,
                'travellers_count' => $travellers,
                'per_person_price' => $perPerson,
                'season' => $season,
                'season_multiplier' => $package->multiplierForSeason($season),
                'total_amount' => $total,
                'amount_paid' => 0,
                'status' => 'awaiting_deposit',
                'departure_date' => $data['departure_date'] ?? null,
                'return_date' => $data['return_date'] ?? null,
                'notes' => $data['notes'] ?? null,
            ]);

            $booking->forceFill([
                'reference' => sprintf('VD-%s-%04d', now()->format('y'), $booking->id),
            ])->save();

            return $booking;
        });

        $this->auditLogger->log(
            'booking.created',
            'Booking '.$booking->reference.' created for '.$package->name.'.',
            $booking,
            [
                'booking_id' => $booking->id,
                'client_id' => $booking->client_id,
                'package_type_id' => $package->id,
                'total_amount' => $booking->total_amount,
                'travellers_count' => $booking->travellers_count,
            ],
            $request->user(),
        );

        $booking->loadMissing('client');

        $this->notifier->announce(
            'New booking created',
            $booking->reference.' for '.$booking->client?->name.' – '.$package->name.', '.$booking->travellers_count.' traveller(s).',
            'booking',
            ['booking_id' => $booking->id, 'client_id' => $booking->client_id, 'total_amount' => $booking->total_amount],
            $request->user(),
        );

        return (new BookingResource($this->loadBooking($booking->fresh())))
            ->response()
            ->setStatusCode(201);
    }

    public function show(Booking $booking): BookingResource
    {
        return new BookingResource($this->loadBooking($booking));
    }

    public function update(UpdateBookingRequest $request, Booking $booking): BookingResource
    {
        $data = $request->validated();
        $booking->loadMissing('packageType');

        $travellers = (int) ($data['travellers_count'] ?? $booking->travellers_count);
        $season = $data['season'] ?? $booking->season;

        if (array_key_exists('per_person_price', $data)) {
            $perPerson = Money::round($data['per_person_price']);
        } elseif (array_key_exists('season', $data)) {
            $perPerson = $booking->packageType->priceForSeason($season);
        } else {
            $perPerson = Money::round($booking->per_person_price);
        }

        $multiplier = $booking->packageType->multiplierForSeason($season);

        $airlineId = array_key_exists('airline_id', $data) ? $data['airline_id'] : $booking->airline_id;
        $hotelId = array_key_exists('hotel_id', $data) ? $data['hotel_id'] : $booking->hotel_id;
        $cabinClass = array_key_exists('cabin_class', $data) ? $data['cabin_class'] : $booking->cabin_class;
        $roomType = array_key_exists('room_type', $data) ? $data['room_type'] : $booking->room_type;

        $subtotal = Money::round($perPerson * $travellers);
        $extras = $this->extrasFor(
            $airlineId ? Airline::query()->find($airlineId) : null,
            $cabinClass,
            $hotelId ? Hotel::query()->find($hotelId) : null,
            $roomType,
            $subtotal,
            $travellers,
            $this->nightsFor(
                $data['departure_date'] ?? $booking->departure_date?->format('Y-m-d'),
                $data['return_date'] ?? $booking->return_date?->format('Y-m-d'),
                $booking->packageType,
            ),
        );
        $total = Money::round($subtotal + $extras);

        if ((float) $booking->amount_paid > $total + 0.0001) {
            throw ValidationException::withMessages([
                'travellers_count' => ['The new total cannot be lower than the amount already paid.'],
            ]);
        }

        $takenByOthers = (int) $booking->packageType->bookings()
            ->whereNotIn('status', ['cancelled', 'refunded'])
            ->whereKeyNot($booking->id)
            ->sum('travellers_count');

        $remaining = max(0, (int) $booking->packageType->slot_limit - $takenByOthers);

        if ($travellers > $remaining) {
            throw ValidationException::withMessages([
                'travellers_count' => ["Only {$remaining} slot(s) remain for {$booking->packageType->name}."],
            ]);
        }

        $booking->fill([
            'travellers_count' => $travellers,
            'season' => $season,
            'season_multiplier' => $multiplier,
            'per_person_price' => $perPerson,
            'total_amount' => $total,
        ]);

        foreach (['airline_id', 'hotel_id', 'trip_type', 'cabin_class', 'room_type', 'departure_date', 'return_date', 'notes'] as $field) {
            if (array_key_exists($field, $data)) {
                $booking->{$field} = $data[$field];
            }
        }

        if (in_array($booking->status, ['active', 'paid'], true)) {
            $booking->status = (float) $booking->amount_paid + 0.0001 >= $total ? 'paid' : 'active';
        }

        $booking->save();

        $this->auditLogger->log(
            'booking.updated',
            'Booking '.$booking->reference.' was updated.',
            $booking,
            ['changes' => array_keys($data), 'total_amount' => $booking->total_amount],
            $request->user(),
        );

        return new BookingResource($this->loadBooking($booking->fresh()));
    }

    public function payment(RecordPaymentRequest $request, Booking $booking): JsonResponse
    {
        $payment = $this->paymentService->record($booking, $request->validated(), $request->user());
        $booking = $this->loadBooking($booking->fresh());

        return response()->json([
            'data' => new PaymentResource($payment),
            'booking' => new BookingResource($booking),
            'tag' => [
                'tag_number' => $booking->tag_number,
                'qr_payload' => $this->tagService->qrPayload($booking),
            ],
        ], 201);
    }

    public function refund(RefundBookingRequest $request, Booking $booking): JsonResponse
    {
        $payment = $this->paymentService->refund($booking, $request->validated(), $request->user());
        $booking = $this->loadBooking($booking->fresh());

        return response()->json([
            'data' => new PaymentResource($payment),
            'booking' => new BookingResource($booking),
        ], 201);
    }

    public function cancel(CancelBookingRequest $request, Booking $booking): BookingResource
    {
        $booking = $this->paymentService->cancel($booking, $request->validated(), $request->user());

        return new BookingResource($this->loadBooking($booking->fresh()));
    }

    public function travel(UpdateTravelRequest $request, Booking $booking): BookingResource
    {
        $data = $request->validated();
        $statuses = [
            'visa_status' => 'visa',
            'flight_status' => 'flight',
            'hotel_status' => 'hotel',
        ];

        $changed = false;

        foreach ($statuses as $field => $type) {
            if (! array_key_exists($field, $data) || $data[$field] === $booking->{$field}) {
                continue;
            }

            $booking->{$field} = $data[$field];

            TravelUpdate::create([
                'booking_id' => $booking->id,
                'type' => $type,
                'status' => $data[$field],
                'notes' => $data['note'] ?? null,
                'updated_by' => $request->user()->id,
            ]);

            $changed = true;
        }

        if (! $changed) {
            throw ValidationException::withMessages([
                'status' => ['Choose at least one new status to update.'],
            ]);
        }

        $booking->save();

        $this->auditLogger->log(
            'travel.updated',
            'Travel status updated for '.($booking->tag_number ?? $booking->reference).'.',
            $booking,
            [
                'booking_id' => $booking->id,
                'visa_status' => $booking->visa_status,
                'flight_status' => $booking->flight_status,
                'hotel_status' => $booking->hotel_status,
            ],
            $request->user(),
        );

        return new BookingResource($this->loadBooking($booking->fresh()));
    }

    private function loadBooking(Booking $booking): Booking
    {
        return $booking->load([
            'client.staff',
            'client.latestBooking.packageType.airline',
            'client.latestBooking.packageType.hotel',
            'client.latestBooking.airline',
            'client.latestBooking.hotel',
            'client.bookings:id,client_id,status,total_amount,amount_paid,created_at',
            'packageType.airline',
            'packageType.hotel',
            'airline',
            'hotel',
            'staff',
            'payments' => fn ($query) => $query->latest('paid_at')->latest('id'),
            'documents.uploader',
            'reminders.creator',
            'travelUpdates.updater',
        ]);
    }

    /**
     * Nights used for a per-night hotel rate: the stay length when dates are
     * known, otherwise the package duration.
     */
    private function nightsFor(?string $departure, ?string $return, PackageType $package): int
    {
        if ($departure && $return) {
            return max(1, (int) Carbon::parse($departure)->diffInDays(Carbon::parse($return)));
        }

        return max(1, (int) ($package->duration_days ?? 1));
    }

    /**
     * Airline cabin and hotel room surcharges, following each partner's fee
     * type (per passenger/night, per booking or percentage of the package).
     */
    private function extrasFor(
        ?Airline $airline,
        ?string $cabinClass,
        ?Hotel $hotel,
        ?string $roomType,
        float $subtotal,
        int $travellers,
        int $nights,
    ): float {
        $airlineFee = 0.0;

        if ($airline && $cabinClass) {
            $cabinFee = collect($airline->classFees())
                ->firstWhere('class', $cabinClass)['fee_amount'] ?? null;

            if ($cabinFee !== null) {
                $airlineFee = match ($airline->fee_type) {
                    Airline::FEE_PER_BOOKING => (float) $cabinFee,
                    Airline::FEE_PERCENTAGE => $subtotal * (float) $cabinFee / 100,
                    default => (float) $cabinFee * $travellers,
                };
            }
        }

        $hotelFee = 0.0;

        if ($hotel && $roomType) {
            $roomFee = collect($hotel->roomTypeFees())
                ->firstWhere('type', $roomType)['fee_amount'] ?? null;

            if ($roomFee !== null) {
                $hotelFee = match ($hotel->fee_type) {
                    Hotel::FEE_PER_BOOKING => (float) $roomFee,
                    Hotel::FEE_PERCENTAGE => $subtotal * (float) $roomFee / 100,
                    default => (float) $roomFee * $nights,
                };
            }
        }

        return Money::round($airlineFee) + Money::round($hotelFee);
    }
}
