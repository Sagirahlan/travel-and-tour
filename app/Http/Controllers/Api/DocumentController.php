<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\Document\StoreDocumentRequest;
use App\Http\Resources\DocumentResource;
use App\Models\Client;
use App\Models\Document;
use App\Services\AuditLogger;
use App\Services\StaffNotifier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;

class DocumentController extends Controller
{
    public function __construct(
        private readonly AuditLogger $auditLogger,
        private readonly StaffNotifier $notifier,
    ) {}

    public function store(StoreDocumentRequest $request, Client $client): JsonResponse
    {
        $file = $request->file('file');
        $extension = strtolower($file->getClientOriginalExtension() ?: (string) $file->extension());
        $filename = Str::uuid()->toString().($extension !== '' ? '.'.$extension : '');

        $path = $file->storeAs('documents/'.$client->id, $filename, 'local');

        $document = Document::create([
            'client_id' => $client->id,
            'booking_id' => $request->validated('booking_id'),
            'uploaded_by' => $request->user()->id,
            'type' => $request->validated('type'),
            'disk' => 'local',
            'path' => $path,
            'original_name' => $file->getClientOriginalName(),
            'mime_type' => $file->getClientMimeType(),
            'size' => $file->getSize(),
        ]);

        $this->auditLogger->log(
            'document.uploaded',
            $document->original_name.' uploaded for '.$client->name.'.',
            $document,
            ['client_id' => $client->id, 'type' => $document->type, 'size' => $document->size],
            $request->user(),
        );

        $this->notifier->announce(
            'Document uploaded',
            $document->original_name.' added for '.$client->name.' by '.$request->user()->name.'.',
            'document',
            ['client_id' => $client->id, 'document_id' => $document->id],
            $request->user(),
        );

        $document->load('uploader');

        return (new DocumentResource($document))->response()->setStatusCode(201);
    }

    public function destroy(Request $request, Document $document): Response
    {
        Storage::disk($document->disk)->delete($document->path);

        $this->auditLogger->log(
            'document.deleted',
            $document->original_name.' was deleted.',
            $document,
            ['client_id' => $document->client_id, 'type' => $document->type],
            $request->user(),
        );

        $document->delete();

        return response()->noContent();
    }

    public function download(Document $document): StreamedResponse
    {
        $disk = Storage::disk($document->disk);

        abort_unless($disk->exists($document->path), 404, 'Document not found.');

        return $disk->download($document->path, $document->original_name);
    }
}
