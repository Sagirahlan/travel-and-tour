<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\URL;

class DocumentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'type' => $this->type,
            'original_name' => $this->original_name,
            'mime_type' => $this->mime_type,
            'size' => (int) $this->size,
            'download_url' => URL::temporarySignedRoute(
                'documents.download',
                now()->addMinutes(30),
                ['document' => $this->id],
            ),
            'client_id' => $this->client_id,
            'booking_id' => $this->booking_id,
            'uploaded_by' => $this->whenLoaded('uploader', fn () => $this->uploader ? new UserSummaryResource($this->uploader) : null),
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
