<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\Client\StoreClientRequest;
use App\Http\Requests\Api\Client\UpdateClientRequest;
use App\Http\Resources\ClientDetailResource;
use App\Http\Resources\ClientResource;
use App\Models\Client;
use App\Services\AuditLogger;
use App\Services\StaffNotifier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

class ClientController extends Controller
{
    public function __construct(
        private readonly AuditLogger $auditLogger,
        private readonly StaffNotifier $notifier,
    ) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $query = Client::query()
            ->with([
                'staff',
                'latestBooking.packageType.airline',
                'latestBooking.packageType.hotel',
                'latestBooking.airline',
                'latestBooking.hotel',
                'bookings:id,client_id,status,total_amount,amount_paid,created_at',
            ])
            ->search($request->query('search'));

        if ($status = $request->query('status')) {
            $query->whereHas('bookings', fn ($bookings) => $bookings->where('status', $status));
        }

        if ($packageId = $request->query('package_id')) {
            $query->whereHas('bookings', fn ($bookings) => $bookings->where('package_type_id', $packageId));
        }

        return ClientResource::collection(
            $query->latest()->paginate(15)->withQueryString()
        );
    }

    public function store(StoreClientRequest $request): JsonResponse
    {
        $client = Client::create([
            ...$request->validated(),
            'staff_id' => $request->user()->id,
        ]);

        $this->auditLogger->log(
            'client.created',
            'Client '.$client->name.' was created.',
            $client,
            ['id_number' => $client->id_number, 'phone' => $client->phone],
            $request->user(),
        );

        $this->notifier->announce(
            'New client registered',
            $client->name.' was added by '.$request->user()->name.'.',
            'client',
            ['client_id' => $client->id],
            $request->user(),
        );

        $client->load(['staff', 'latestBooking.packageType.airline', 'latestBooking.packageType.hotel', 'latestBooking.airline', 'latestBooking.hotel', 'bookings']);

        return (new ClientResource($client))->response()->setStatusCode(201);
    }

    public function checkId(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'id_number' => ['required', 'string', 'max:100'],
        ]);

        $value = strtolower(trim($validated['id_number']));

        $client = Client::withTrashed()
            ->where(function ($query) use ($value) {
                $query->whereRaw('LOWER(nin) = ?', [$value])
                    ->orWhereRaw('LOWER(id_number) = ?', [$value]);
            })
            ->first(['id', 'name', 'phone', 'nin', 'id_type', 'id_number']);

        return response()->json([
            'data' => [
                'exists' => $client !== null,
                'client' => $client,
            ],
        ]);
    }

    public function show(Client $client): ClientDetailResource
    {
        $client->load([
            'staff',
            'latestBooking.packageType.airline',
            'latestBooking.packageType.hotel',
            'latestBooking.airline',
            'latestBooking.hotel',
            'bookings' => fn ($query) => $query->with(['packageType.airline', 'packageType.hotel', 'airline', 'hotel', 'staff'])->latest(),
            'documents.uploader',
        ]);

        return new ClientDetailResource($client);
    }

    public function update(UpdateClientRequest $request, Client $client): ClientResource
    {
        $client->fill($request->validated())->save();

        $this->auditLogger->log(
            'client.updated',
            'Client '.$client->name.' was updated.',
            $client,
            ['changes' => array_keys($request->validated())],
            $request->user(),
        );

        $client->load(['staff', 'latestBooking.packageType.airline', 'latestBooking.packageType.hotel', 'latestBooking.airline', 'latestBooking.hotel', 'bookings']);

        return new ClientResource($client);
    }

    public function destroy(Request $request, Client $client): Response
    {
        $this->auditLogger->log(
            'client.deleted',
            'Client '.$client->name.' was deleted.',
            $client,
            ['id_number' => $client->id_number],
            $request->user(),
        );

        $client->delete();

        return response()->noContent();
    }
}
