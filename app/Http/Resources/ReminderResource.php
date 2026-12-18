<?php

namespace App\Http\Resources;

use App\Support\Phone;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ReminderResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $client = $this->relationLoaded('client') ? $this->client : $this->client()->first();
        $shareUrl = null;

        if ($client !== null) {
            $shareUrl = $this->channel === 'sms'
                ? Phone::sms($client->phone, $this->message)
                : Phone::whatsapp($client->phone, $this->message);
        }

        return [
            'id' => $this->id,
            'channel' => $this->channel,
            'message' => $this->message,
            'status' => $this->status,
            'sent_at' => $this->sent_at?->toISOString(),
            'share_url' => $shareUrl,
            'client' => $this->whenLoaded('client', fn () => [
                'id' => $this->client->id,
                'name' => $this->client->name,
                'phone' => $this->client->phone,
            ]),
            'booking' => $this->whenLoaded('booking', fn () => [
                'id' => $this->booking->id,
                'reference' => $this->booking->reference,
                'tag_number' => $this->booking->tag_number,
            ]),
            'created_by' => $this->whenLoaded('creator', fn () => $this->creator ? new UserSummaryResource($this->creator) : null),
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
