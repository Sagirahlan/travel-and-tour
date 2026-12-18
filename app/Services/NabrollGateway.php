<?php

namespace App\Services;

use App\Support\Money;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class NabrollGateway
{
    public function initiate(
        string $payerRefNo,
        float $amount,
        string $payerName,
        ?string $email,
        ?string $mobile,
        string $description,
        ?string $responseUrl = null,
        ?string $metaData = null,
        ?string $feeBearer = null,
    ): array {
        $payload = $this->basePayload($payerRefNo, $amount, $payerName, $email, $mobile, $description, $responseUrl, $metaData, $feeBearer);

        return $this->post('/api/v1/transactions/initiate', $payload);
    }

    public function regenerate(
        string $payerRefNo,
        float $amount,
        string $payerName,
        ?string $email,
        ?string $mobile,
        string $description,
        ?string $responseUrl = null,
        ?string $metaData = null,
        ?string $feeBearer = null,
    ): array {
        $payload = $this->basePayload($payerRefNo, $amount, $payerName, $email, $mobile, $description, $responseUrl, $metaData, $feeBearer);

        return $this->post('/api/v1/transactions/inittransactionref', $payload);
    }

    public function verify(string $payerRefNo, float $amount, string $transactionRef): array
    {
        $hashString = $payerRefNo.Money::raw($amount).$transactionRef.config('nabroll.public_key');

        return $this->post('/api/v1/transactions/verify', [
            'ApiKey' => config('nabroll.public_key'),
            'Hash' => hash_hmac('sha256', $hashString, config('nabroll.secret_key')),
            'TransactionRef' => $transactionRef,
        ]);
    }

    private function basePayload(
        string $payerRefNo,
        float $amount,
        string $payerName,
        ?string $email,
        ?string $mobile,
        string $description,
        ?string $responseUrl,
        ?string $metaData,
        ?string $feeBearer,
    ): array {
        $hashString = $payerRefNo.Money::raw($amount).config('nabroll.public_key');

        return array_filter([
            'ApiKey' => config('nabroll.public_key'),
            'Hash' => hash_hmac('sha256', $hashString, config('nabroll.secret_key')),
            'Amount' => Money::raw($amount),
            'PayerRefNo' => $payerRefNo,
            'PayerName' => $payerName,
            'Email' => $email,
            'Mobile' => $mobile,
            'Description' => $description,
            'ResponseUrl' => $responseUrl,
            'MetaData' => $metaData,
            'FeeBearer' => $feeBearer ?? config('nabroll.fee_bearer'),
        ], fn ($value) => $value !== null);
    }

    private function post(string $path, array $payload): array
    {
        // The documented content type is application/json, but the live
        // endpoint only parses form-encoded bodies — a JSON body makes every
        // field come back as "required".
        $response = Http::asForm()
            ->acceptJson()
            ->timeout(30)
            ->post(config('nabroll.base_url').$path, $payload);

        if (! $response->successful()) {
            throw new RuntimeException(
                'NABRoll request to '.$path.' failed with HTTP '.$response->status().'.'
            );
        }

        $data = $response->json() ?? [];

        if (($data['code'] ?? null) !== '00') {
            throw new RuntimeException($data['msg'] ?? 'NABRoll request was unsuccessful.');
        }

        return $data;
    }
}
