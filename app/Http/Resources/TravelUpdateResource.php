<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class TravelUpdateResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'type' => $this->type,
            'status' => $this->status,
            'notes' => $this->notes,
            'updated_by' => $this->whenLoaded('updater', fn () => $this->updater ? new UserSummaryResource($this->updater) : null),
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
