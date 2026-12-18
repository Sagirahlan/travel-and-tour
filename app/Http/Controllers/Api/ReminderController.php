<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\Reminder\StoreReminderRequest;
use App\Http\Requests\Api\Reminder\UpdateReminderRequest;
use App\Http\Resources\ReminderResource;
use App\Models\Booking;
use App\Models\Reminder;
use App\Services\AuditLogger;
use App\Services\StaffNotifier;
use App\Support\Money;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class ReminderController extends Controller
{
    public function __construct(
        private readonly AuditLogger $auditLogger,
        private readonly StaffNotifier $notifier,
    ) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $query = Reminder::query()
            ->with(['client', 'booking', 'creator'])
            ->latest();

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        if ($channel = $request->query('channel')) {
            $query->where('channel', $channel);
        }

        return ReminderResource::collection(
            $query->paginate(15)->withQueryString()
        );
    }

    public function store(StoreReminderRequest $request, Booking $booking): JsonResponse
    {
        $booking->loadMissing(['client', 'packageType']);
        $message = $request->validated('message');

        if ($message === null || trim($message) === '') {
            $message = sprintf(
                'Dear %s, your Steadfast Tech balance of %s for %s (%s) is due. Kindly contact us to complete payment. Thank you.',
                $booking->client->name,
                Money::naira($booking->balance()),
                $booking->packageType->name,
                $booking->tag_number ?? $booking->reference,
            );
        }

        $reminder = Reminder::create([
            'client_id' => $booking->client_id,
            'booking_id' => $booking->id,
            'created_by' => $request->user()->id,
            'channel' => $request->validated('channel'),
            'message' => $message,
            'status' => 'queued',
        ]);

        $this->auditLogger->log(
            'reminder.created',
            'Reminder queued for '.$booking->client->name.'.',
            $reminder,
            [
                'booking_id' => $booking->id,
                'client_id' => $booking->client_id,
                'channel' => $reminder->channel,
            ],
            $request->user(),
        );

        $this->notifier->announce(
            'Follow-up reminder queued',
            $reminder->channel.' reminder for '.$booking->client->name.' ('.($booking->tag_number ?? $booking->reference).').',
            'reminder',
            ['booking_id' => $booking->id, 'client_id' => $booking->client_id, 'reminder_id' => $reminder->id],
            $request->user(),
        );

        $reminder->load(['client', 'booking', 'creator']);

        return (new ReminderResource($reminder))->response()->setStatusCode(201);
    }

    public function update(UpdateReminderRequest $request, Reminder $reminder): ReminderResource
    {
        $status = $request->validated('status');
        $reminder->status = $status;
        $reminder->sent_at = $status === 'sent' ? now() : null;
        $reminder->save();

        $this->auditLogger->log(
            'reminder.updated',
            'Reminder marked as '.$status.'.',
            $reminder,
            ['status' => $status, 'booking_id' => $reminder->booking_id],
            $request->user(),
        );

        $reminder->load(['client', 'booking', 'creator']);

        return new ReminderResource($reminder);
    }
}
