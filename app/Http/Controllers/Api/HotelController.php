<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\Hotel\StoreHotelRequest;
use App\Http\Requests\Api\Hotel\UpdateHotelRequest;
use App\Http\Resources\HotelResource;
use App\Models\Hotel;
use App\Services\AuditLogger;
use App\Support\Money;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class HotelController extends Controller
{
    public function __construct(
        private readonly AuditLogger $auditLogger,
    ) {}

    public function index(): AnonymousResourceCollection
    {
        return HotelResource::collection(Hotel::query()->active()->orderBy('name')->get());
    }

    public function store(StoreHotelRequest $request): JsonResponse
    {
        $data = $request->validated();

        $hotel = Hotel::create([
            ...$data,
            'fee_amount' => Money::round($data['fee_amount']),
            'room_types' => $this->normalizeRoomTypes($data['room_types'] ?? null, $data['fee_amount']),
            'star_rating' => $data['star_rating'] ?? 3,
            'fee_type' => $data['fee_type'] ?? Hotel::FEE_PER_NIGHT,
            'is_active' => $data['is_active'] ?? true,
        ]);

        $this->auditLogger->log(
            'hotel.created',
            'Hotel '.$hotel->name.' ('.$hotel->city.') registered.',
            $hotel,
            ['hotel_id' => $hotel->id, 'fee_amount' => $hotel->fee_amount],
            $request->user(),
        );

        return response()->json(['data' => new HotelResource($hotel)], 201);
    }

    public function show(Hotel $hotel): JsonResponse
    {
        return response()->json(['data' => new HotelResource($hotel)]);
    }

    public function update(UpdateHotelRequest $request, Hotel $hotel): JsonResponse
    {
        $data = $request->validated();

        if (isset($data['fee_amount'])) {
            $data['fee_amount'] = Money::round($data['fee_amount']);
        }
        if (array_key_exists('room_types', $data)) {
            $data['room_types'] = $this->normalizeRoomTypes(
                $data['room_types'],
                $data['fee_amount'] ?? $hotel->fee_amount,
            );
        }

        $hotel->update($data);

        $this->auditLogger->log(
            'hotel.updated',
            'Hotel '.$hotel->name.' details updated.',
            $hotel,
            ['hotel_id' => $hotel->id],
            $request->user(),
        );

        return response()->json(['data' => new HotelResource($hotel)]);
    }

    public function destroy(Request $request, Hotel $hotel): JsonResponse
    {
        $hotel->delete();

        $this->auditLogger->log(
            'hotel.deleted',
            'Hotel '.$hotel->name.' removed from the directory.',
            $hotel,
            ['hotel_id' => $hotel->id],
            $request->user(),
        );

        return response()->json(['data' => ['deleted' => true]]);
    }

    /**
     * Fill every known room type (null = not offered) and keep the flat
     * fee_amount in sync with the single-room rate for legacy consumers.
     */
    private function normalizeRoomTypes(?array $roomTypes, $fallbackFee): array
    {
        $provided = collect($roomTypes ?? [])
            ->filter(fn ($entry) => in_array($entry['type'] ?? null, Hotel::ROOM_TYPES, true))
            ->mapWithKeys(fn ($entry) => [
                $entry['type'] => isset($entry['fee_amount']) && $entry['fee_amount'] !== null
                    ? Money::round((float) $entry['fee_amount'])
                    : null,
            ]);

        $normalized = collect(Hotel::ROOM_TYPES)
            ->map(fn (string $type) => [
                'type' => $type,
                'fee_amount' => $provided->get($type),
            ])
            ->all();

        if ($normalized[0]['fee_amount'] === null && $fallbackFee !== null) {
            $normalized[0]['fee_amount'] = Money::round((float) $fallbackFee);
        }

        return $normalized;
    }
}
