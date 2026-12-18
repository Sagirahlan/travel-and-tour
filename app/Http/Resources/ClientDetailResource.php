<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

class ClientDetailResource extends ClientResource
{
    public function toArray(Request $request): array
    {
        return array_merge(parent::toArray($request), [
            'bookings' => $this->whenLoaded('bookings', fn () => BookingResource::collection($this->bookings)),
            'documents' => $this->whenLoaded('documents', fn () => DocumentResource::collection($this->documents)),
        ]);
    }
}
