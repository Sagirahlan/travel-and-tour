<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\BookingResource;
use App\Http\Resources\ClientResource;
use App\Services\QrService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class QrController extends Controller
{
    public function __construct(
        private readonly QrService $qrService,
    ) {}

    /**
     * Resolve a scanned QR payload to the client or booking it belongs to.
     */
    public function resolve(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'payload' => ['required', 'string', 'max:512'],
        ]);

        $payload = $validated['payload'];

        if ($client = $this->qrService->resolveClient($payload)) {
            $client->load([
                'staff',
                'latestBooking.packageType.airline',
                'latestBooking.packageType.hotel',
                'latestBooking.airline',
                'latestBooking.hotel',
                'bookings',
            ]);

            return response()->json([
                'type' => 'client',
                'data' => new ClientResource($client),
            ]);
        }

        if ($booking = $this->qrService->resolveBooking($payload)) {
            $booking->load([
                'client',
                'packageType.airline',
                'packageType.hotel',
                'airline',
                'hotel',
                'staff',
                'payments',
            ]);

            return response()->json([
                'type' => 'booking',
                'data' => new BookingResource($booking),
            ]);
        }

        return response()->json([
            'message' => 'This QR code is not valid or the record no longer exists.',
        ], 422);
    }
}
