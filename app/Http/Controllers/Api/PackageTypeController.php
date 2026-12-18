<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\PackageType\StorePackageTypeRequest;
use App\Http\Requests\Api\PackageType\UpdatePackageTypeRequest;
use App\Http\Resources\PackageTypeResource;
use App\Models\PackageType;
use App\Services\AuditLogger;
use App\Support\Money;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class PackageTypeController extends Controller
{
    public function __construct(
        private readonly AuditLogger $auditLogger,
    ) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $query = PackageType::query()
            ->with(['airline', 'hotel'])
            ->active()
            ->orderBy('sort_order');

        if ($country = $request->query('country')) {
            $query->where('country', $country);
        }

        return PackageTypeResource::collection($query->get());
    }

    public function store(StorePackageTypeRequest $request): JsonResponse
    {
        $data = $request->validated();

        $package = PackageType::create([
            ...$data,
            'code' => strtoupper($data['code']),
            'slug' => $this->uniqueSlug($data['name']),
            'base_price' => Money::round($data['base_price']),
            'low_season_multiplier' => $data['low_season_multiplier'] ?? 0.90,
            'high_season_multiplier' => $data['high_season_multiplier'] ?? 1.15,
            'peak_season_multiplier' => $data['peak_season_multiplier'] ?? 1.30,
            'icon' => $data['icon'] ?? 'plane',
            'accent_color' => $data['accent_color'] ?? '#0F6B5C',
            'is_active' => $data['is_active'] ?? true,
            'sort_order' => ((int) PackageType::max('sort_order')) + 1,
        ]);

        $this->auditLogger->log(
            'package.created',
            'Package '.$package->name.' ('.$package->code.') added to the catalog.',
            $package,
            ['package_id' => $package->id, 'base_price' => $package->base_price],
            $request->user(),
        );

        $package->load(['airline', 'hotel']);

        return response()->json(['data' => new PackageTypeResource($package)], 201);
    }

    public function show(Request $request, PackageType $packageType): JsonResponse
    {
        // The mobile catalog only lists active packages; managers may preview
        // a deactivated one directly.
        if (! $packageType->is_active && ! $request->user()?->isManager()) {
            abort(404);
        }

        $packageType->loadMissing(['airline', 'hotel']);

        return response()->json(['data' => new PackageTypeResource($packageType)]);
    }

    public function update(UpdatePackageTypeRequest $request, PackageType $packageType): JsonResponse
    {
        $data = $request->validated();

        if (isset($data['base_price'])) {
            $data['base_price'] = Money::round($data['base_price']);
        }

        $packageType->update($data);

        $this->auditLogger->log(
            'package.updated',
            'Package '.$packageType->name.' ('.$packageType->code.') updated.',
            $packageType,
            ['package_id' => $packageType->id, 'changes' => array_keys($data)],
            $request->user(),
        );

        $packageType->load(['airline', 'hotel']);

        return response()->json(['data' => new PackageTypeResource($packageType)]);
    }

    public function destroy(Request $request, PackageType $packageType): JsonResponse
    {
        if ($packageType->bookings()->exists()) {
            throw ValidationException::withMessages([
                'package' => ['This package already has bookings and cannot be deleted. Deactivate it instead.'],
            ]);
        }

        $this->auditLogger->log(
            'package.deleted',
            'Package '.$packageType->name.' ('.$packageType->code.') removed from the catalog.',
            $packageType,
            ['package_id' => $packageType->id, 'code' => $packageType->code],
            $request->user(),
        );

        $packageType->delete();

        return response()->json(['message' => 'Package deleted.']);
    }

    private function uniqueSlug(string $name): string
    {
        $base = Str::slug($name) ?: 'package';
        $slug = $base;

        while (PackageType::query()->where('slug', $slug)->exists()) {
            $slug = $base.'-'.Str::lower(Str::random(4));
        }

        return $slug;
    }
}
