<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\Airline\StoreAirlineRequest;
use App\Http\Requests\Api\Airline\UpdateAirlineRequest;
use App\Http\Resources\AirlineResource;
use App\Models\Airline;
use App\Services\AuditLogger;
use App\Support\Money;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class AirlineController extends Controller
{
    public function __construct(
        private readonly AuditLogger $auditLogger,
    ) {}

    public function index(): AnonymousResourceCollection
    {
        return AirlineResource::collection(Airline::query()->active()->orderBy('name')->get());
    }

    public function store(StoreAirlineRequest $request): JsonResponse
    {
        $data = $request->validated();

        $airline = Airline::create([
            ...$data,
            'iata_code' => strtoupper($data['iata_code']),
            'fee_amount' => Money::round($data['fee_amount'] ?? 0),
            'fee_type' => $data['fee_type'] ?? Airline::FEE_PER_PASSENGER,
            'classes' => $this->normalizeClasses($data['classes'] ?? null, $data['fee_amount'] ?? null),
            'is_active' => $data['is_active'] ?? true,
        ]);

        $this->auditLogger->log(
            'airline.created',
            'Airline '.$airline->name.' ('.$airline->iata_code.') registered.',
            $airline,
            ['airline_id' => $airline->id, 'fee_amount' => $airline->fee_amount],
            $request->user(),
        );

        return response()->json(['data' => new AirlineResource($airline)], 201);
    }

    public function show(Airline $airline): JsonResponse
    {
        return response()->json(['data' => new AirlineResource($airline)]);
    }

    public function update(UpdateAirlineRequest $request, Airline $airline): JsonResponse
    {
        $data = $request->validated();

        if (isset($data['fee_amount'])) {
            $data['fee_amount'] = Money::round($data['fee_amount']);
        }
        if (isset($data['iata_code'])) {
            $data['iata_code'] = strtoupper($data['iata_code']);
        }
        if (array_key_exists('classes', $data)) {
            $data['classes'] = $this->normalizeClasses(
                $data['classes'],
                $data['fee_amount'] ?? $airline->classFees()[0]['fee_amount'] ?? $airline->fee_amount,
            );
        }

        $airline->update($data);

        $this->auditLogger->log(
            'airline.updated',
            'Airline '.$airline->name.' details updated.',
            $airline,
            ['airline_id' => $airline->id],
            $request->user(),
        );

        return response()->json(['data' => new AirlineResource($airline)]);
    }

    public function destroy(Request $request, Airline $airline): JsonResponse
    {
        $airline->delete();

        $this->auditLogger->log(
            'airline.deleted',
            'Airline '.$airline->name.' removed from the directory.',
            $airline,
            ['airline_id' => $airline->id],
            $request->user(),
        );

        return response()->json(['data' => ['deleted' => true]]);
    }

    /**
     * Fill every known cabin class (null = not offered) and keep the flat
     * fee_amount in sync with the economy fee for legacy consumers.
     */
    private function normalizeClasses(?array $classes, $fallbackFee): array
    {
        $provided = collect($classes ?? [])
            ->filter(fn ($entry) => in_array($entry['class'] ?? null, Airline::CABIN_CLASSES, true))
            ->mapWithKeys(fn ($entry) => [
                $entry['class'] => isset($entry['fee_amount']) && $entry['fee_amount'] !== null
                    ? Money::round((float) $entry['fee_amount'])
                    : null,
            ]);

        $normalized = collect(Airline::CABIN_CLASSES)
            ->map(fn (string $class) => [
                'class' => $class,
                'fee_amount' => $provided->get($class),
            ])
            ->all();

        if ($normalized[0]['fee_amount'] === null && $fallbackFee !== null) {
            $normalized[0]['fee_amount'] = Money::round((float) $fallbackFee);
        }

        return $normalized;
    }
}
