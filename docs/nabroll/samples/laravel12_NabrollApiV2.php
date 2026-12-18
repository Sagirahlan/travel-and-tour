<?php

namespace App\Services;

use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * NabrollApiV2 — Laravel 12 Service for the NABRoll API v2.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * INSTALLATION
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * 1. Copy this file to  app/Services/NabrollApiV2.php
 *
 * 2. Publish config — add to config/services.php:
 *
 *      'nabroll' => [
 *          'base_url'   => env('NABROLL_BASE_URL', 'https://api.nabroll.com.ng'),
 *          'api_key'    => env('NABROLL_API_KEY'),
 *          'api_secret' => env('NABROLL_API_SECRET'),
 *          'timeout'    => env('NABROLL_TIMEOUT', 30),
 *          'cache_ttl'  => env('NABROLL_CACHE_TTL', 800),  // seconds before token auto-refresh
 *      ],
 *
 * 3. Register as a singleton in AppServiceProvider:
 *
 *      $this->app->singleton(NabrollApiV2::class, fn() => new NabrollApiV2());
 *
 * 4. Inject or resolve:
 *
 *      public function __construct(private NabrollApiV2 $nabroll) {}
 *
 *      // M2M login (server-to-server)
 *      $this->nabroll->loginM2M();
 *      $balance = $this->nabroll->walletBalance();
 *
 *      // User login
 *      $this->nabroll->loginUser('alice', 'P@ssw0rd!');
 *      $this->nabroll->verifyTfa('123456');
 *      $result = $this->nabroll->approveSchedule('BATCH-001');
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * TOKEN CACHING
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * Tokens are stored in Laravel's cache (default driver). The cache key is:
 *   nabroll_api_v2_token_{org_key_hash}
 *
 * The TTL is set to config('services.nabroll.cache_ttl') (default 800s, so the
 * 15-minute JWT has a 100-second auto-refresh margin). Override via env
 * NABROLL_CACHE_TTL.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * RESPONSE SHAPE
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * All methods return an associative array:
 *   [
 *     'success' => true|false,
 *     'status'  => 'SUCCESSFUL'|'INVALID'|…,
 *     'code'    => '00'|'03'|…,
 *     'message' => '…',
 *     'data'    => […],
 *     '_http'   => 200,
 *   ]
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * REQUIREMENTS
 *   Laravel 10+  |  PHP 8.1+  |  illuminate/http (bundled with Laravel)
 *
 * @package  nabroll/laravel-client
 * @version  1.0.0
 */
class NabrollApiV2
{
    private string $baseUrl;
    private string $apiKey;
    private string $apiSecret;
    private int    $timeout;
    private int    $cacheTtl;
    private string $cacheKey;

    /** Holds a one-shot TFA code to be sent on the next request only. */
    private ?string $oneShotTfa = null;

    public function __construct()
    {
        $this->baseUrl   = rtrim(config('services.nabroll.base_url', ''), '/');
        $this->apiKey    = config('services.nabroll.api_key', '');
        $this->apiSecret = config('services.nabroll.api_secret', '');
        $this->timeout   = (int) config('services.nabroll.timeout', 30);
        $this->cacheTtl  = (int) config('services.nabroll.cache_ttl', 800);
        $this->cacheKey  = 'nabroll_api_v2_token_' . substr(md5($this->apiKey), 0, 12);
    }

    // =========================================================================
    // AUTH
    // =========================================================================

    /** Obtain an org-scoped M2M token via HMAC mint (secret never POSTed). Cached automatically. */
    public function loginM2M(): array
    {
        $res = $this->callHmacMint('POST', '/api/v2/auth/m2m', body: new \stdClass());
        $this->storeToken($res);
        return $res;
    }

    /** Authenticate a named user (HMAC + username + md5 pwd). Returns token with TFA pending. */
    public function loginUser(string $username, string $password): array
    {
        $res = $this->callHmacMint('POST', '/api/v2/auth/login', body: [
            'username' => strtolower(trim($username)),
            'pwd'      => $this->wirePwdMd5($password),
        ]);
        $this->storeToken($res);
        return $res;
    }

    /**
     * Integrator auto-login: HMAC + username + userid (no password).
     * Same user JWT as loginUser(); TFA still via verifyTfa() at approvals.
     */
    public function loginUserAuto(string $username, int $userId): array
    {
        $res = $this->callHmacMint('POST', '/api/v2/auth/user-auto-login', body: [
            'username' => strtolower(trim($username)),
            'userid'   => $userId,
        ]);
        $this->storeToken($res);
        return $res;
    }

    /** Elevate the current token with a 6-digit TFA code. */
    public function verifyTfa(string $code): array
    {
        $res = $this->call('POST', '/api/v2/auth/tfa-verify', body: ['tfaCode' => $code]);
        $this->storeToken($res);
        return $res;
    }

    /** Queue a one-shot TFA code for the very next request (avoids token rotation). */
    public function setOneShotTfa(string $code): static
    {
        $this->oneShotTfa = $code;
        return $this;
    }

    /** Refresh the 24-hour password-revalidation gate. */
    public function revalidatePassword(string $password): array
    {
        $res = $this->call('POST', '/api/v2/auth/revalidate-password', body: ['pwd' => $password]);
        $this->storeToken($res);
        return $res;
    }

    /** Rotate the current token. Called automatically on near-expiry. */
    public function refresh(): array
    {
        $res = $this->call('POST', '/api/v2/auth/refresh');
        $this->storeToken($res);
        return $res;
    }

    /** Revoke the current token and clear cache. */
    public function logout(): array
    {
        $res = $this->call('POST', '/api/v2/auth/logout');
        Cache::forget($this->cacheKey);
        return $res;
    }

    /** Echo claims + scopes for the current token. */
    public function me(): array
    {
        return $this->call('GET', '/api/v2/auth/me');
    }

    // =========================================================================
    // COLLECTIONS
    // =========================================================================

    public function listCollections(array $filters = [], int $page = 1, int $perPage = 25): array
    {
        return $this->call('GET', '/api/v2/collections', query: array_merge($filters, compact('page') + ['per_page' => $perPage]));
    }

    public function collectionsSummary(?string $from = null, ?string $to = null): array
    {
        return $this->call('GET', '/api/v2/collections/summary', query: array_filter(compact('from', 'to')));
    }

    public function readCollection(int $id): array
    {
        return $this->call('GET', "/api/v2/collections/{$id}");
    }

    // =========================================================================
    // ORGANISATIONS
    // =========================================================================

    public function orgProfile(): array          { return $this->call('GET', '/api/v2/org/profile'); }
    public function orgSubOrgs(): array           { return $this->call('GET', '/api/v2/org/sub-orgs'); }
    public function orgPaymentMethods(): array    { return $this->call('GET', '/api/v2/org/payment-methods'); }
    public function orgBanks(): array             { return $this->call('GET', '/api/v2/org/banks'); }

    // =========================================================================
    // BANKS DIRECTORY
    // =========================================================================

    public function listBanks(array $filters = [], int $page = 1, int $perPage = 50): array
    {
        return $this->call('GET', '/api/v2/banks', query: array_merge($filters, compact('page') + ['per_page' => $perPage]));
    }

    public function readBank(string $bankCode): array
    {
        return $this->call('GET', '/api/v2/banks/' . rawurlencode($bankCode));
    }

    // =========================================================================
    // SETTLEMENTS
    // =========================================================================

    public function listSettlements(array $filters = [], int $page = 1, int $perPage = 25): array
    {
        return $this->call('GET', '/api/v2/settlements', query: array_merge($filters, compact('page') + ['per_page' => $perPage]));
    }

    public function readSettlement(string $id): array
    {
        return $this->call('GET', '/api/v2/settlements/' . rawurlencode($id));
    }

    // =========================================================================
    // ACCOUNT SELF-SERVICE
    // =========================================================================

    public function accountProfile(): array
    {
        return $this->call('GET', '/api/v2/account/profile');
    }

    public function updateAccountProfile(array $data): array
    {
        return $this->call('POST', '/api/v2/account/profile', body: $data);
    }

    /** Requires TFA elevation — call verifyTfa() or setOneShotTfa() first. */
    public function changePassword(string $current, string $newPassword): array
    {
        return $this->call('POST', '/api/v2/account/change-password', body: [
            'current_pwd' => $current,
            'new_pwd'     => $newPassword,
        ]);
    }

    public function tfaStatus(): array
    {
        return $this->call('GET', '/api/v2/account/tfa-status');
    }

    // =========================================================================
    // CLIENT WALLETS
    // =========================================================================

    public function listClientWallets(int $page = 1, int $perPage = 25): array
    {
        return $this->call('GET', '/api/v2/client-wallets', query: ['page' => $page, 'per_page' => $perPage]);
    }

    public function createClientWallet(array $data): array
    {
        return $this->call('POST', '/api/v2/client-wallets', body: $data);
    }

    public function readClientWallet(string $id): array
    {
        return $this->call('GET', '/api/v2/client-wallets/' . rawurlencode($id));
    }

    public function clientWalletHistory(string $id, array $filters = [], int $page = 1, int $perPage = 25): array
    {
        return $this->call('GET', '/api/v2/client-wallets/' . rawurlencode($id) . '/history',
            query: array_merge($filters, ['page' => $page, 'per_page' => $perPage]));
    }

    // =========================================================================
    // PAYMENTS — BANK ACCOUNTS
    // =========================================================================

    public function listBankAccounts(int $page = 1, int $perPage = 25): array
    {
        return $this->call('GET', '/api/v2/payments/bank-accounts', query: compact('page') + ['per_page' => $perPage]);
    }

    public function createBankAccount(array $data): array
    {
        return $this->call('POST', '/api/v2/payments/bank-accounts', body: $data);
    }

    /** Requires TFA. */
    public function approveBankAccount(int $id): array
    {
        return $this->call('POST', "/api/v2/payments/bank-accounts/{$id}/approve");
    }

    public function revokeBankAccount(int $id): array
    {
        return $this->call('POST', "/api/v2/payments/bank-accounts/{$id}/revoke");
    }

    public function listPaymentMethods(): array
    {
        return $this->call('GET', '/api/v2/payments/payment-methods');
    }

    // =========================================================================
    // PAYMENTS — SCHEDULES
    // =========================================================================

    public function listSchedules(int $page = 1, int $perPage = 25, ?string $status = null): array
    {
        $q = ['page' => $page, 'per_page' => $perPage];
        if ($status) $q['status'] = $status;
        return $this->call('GET', '/api/v2/payments/schedules', query: $q);
    }

    public function createSchedule(array $data): array
    {
        return $this->call('POST', '/api/v2/payments/schedules', body: $data);
    }

    public function readSchedule(string $batchId): array
    {
        return $this->call('GET', "/api/v2/payments/schedules/{$batchId}");
    }

    public function pendingSchedules(): array
    {
        return $this->call('GET', '/api/v2/payments/schedules/pending');
    }

    public function submitSchedule(string $batchId): array
    {
        return $this->call('POST', "/api/v2/payments/schedules/{$batchId}/submit");
    }

    /** Requires TFA. Pending/Partial Approval; final level queues NIBSS convert. */
    public function approveSchedule(string $batchId): array
    {
        return $this->call('POST', "/api/v2/payments/schedules/{$batchId}/approve");
    }

    /** Draft hard-delete only. For Pending+ use rejectSchedule(). */
    public function cancelSchedule(string $batchId): array
    {
        return $this->call('POST', "/api/v2/payments/schedules/{$batchId}/cancel");
    }

    /**
     * Soft-reject Pending / Partial Approval schedule (whole or selected items).
     *
     * @param  list<int>|null  $itemIds
     */
    public function rejectSchedule(string $batchId, string $reason, ?array $itemIds = null): array
    {
        $body = ['reason' => $reason];
        if (is_array($itemIds) && count($itemIds) > 0) {
            $body['item_ids'] = array_values(array_map('intval', $itemIds));
        }
        return $this->call('POST', "/api/v2/payments/schedules/{$batchId}/reject", body: $body);
    }

    public function listScheduleItems(string $batchId, int $page = 1, int $perPage = 50): array
    {
        return $this->call('GET', "/api/v2/payments/schedules/{$batchId}/items",
            query: ['page' => $page, 'per_page' => $perPage]);
    }

    public function addScheduleItem(string $batchId, array $data): array
    {
        return $this->call('POST', "/api/v2/payments/schedules/{$batchId}/items", body: $data);
    }

    public function deleteScheduleItem(string $batchId, int $itemId): array
    {
        return $this->call('POST', "/api/v2/payments/schedules/{$batchId}/items/{$itemId}/delete");
    }

    // =========================================================================
    // PAYMENTS — DISBURSEMENTS
    // =========================================================================

    public function listDisbursements(int $page = 1, int $perPage = 25, ?string $status = null): array
    {
        $q = ['page' => $page, 'per_page' => $perPage];
        if ($status) $q['status'] = $status;
        return $this->call('GET', '/api/v2/payments/disbursements', query: $q);
    }

    public function readDisbursement(int $id): array        { return $this->call('GET',  "/api/v2/payments/disbursements/{$id}"); }
    public function requeryDisbursement(int $id): array     { return $this->call('POST', "/api/v2/payments/disbursements/{$id}/requery"); }
    public function cancelDisbursement(int $id): array      { return $this->call('POST', "/api/v2/payments/disbursements/{$id}/cancel"); }

    // =========================================================================
    // WALLETS
    // =========================================================================

    public function walletBalance(string $currency = 'NGN'): array
    {
        return $this->call('GET', '/api/v2/wallets/balance', query: ['currency' => $currency]);
    }

    public function walletHistory(array $filters = [], int $limit = 50, int $offset = 0): array
    {
        return $this->call('GET', '/api/v2/wallets/history',
            query: array_merge(array_filter($filters), ['limit' => $limit, 'offset' => $offset]));
    }

    public function walletFinancialServices(): array        { return $this->call('GET', '/api/v2/wallets/financial-services'); }
    public function walletCredit(array $data): array        { return $this->call('POST', '/api/v2/wallets/credit',  body: $data); }
    public function walletDebit(array $data): array         { return $this->call('POST', '/api/v2/wallets/debit',   body: $data); }
    public function walletCharge(array $data): array        { return $this->call('POST', '/api/v2/wallets/charge',  body: $data); }
    public function walletHold(array $data): array          { return $this->call('POST', '/api/v2/wallets/hold',    body: $data); }
    public function walletRelease(array $data): array       { return $this->call('POST', '/api/v2/wallets/release', body: $data); }
    /** Requires TFA. */
    public function walletTransfer(array $data): array      { return $this->call('POST', '/api/v2/wallets/transfer', body: $data); }
    /** Requires TFA. */
    public function walletReverse(array $data): array       { return $this->call('POST', '/api/v2/wallets/reverse',  body: $data); }

    // =========================================================================
    // VERIFY
    // =========================================================================

    public function verifyAccountName(string $bankCode, string $acctNo): array
    {
        return $this->call('GET', '/api/v2/verify/account-name', query: compact('bankCode', 'acctNo'));
    }

    public function verifyNuban(string $bankCode, string $acctNo): array
    {
        return $this->call('GET', '/api/v2/verify/nuban', query: compact('bankCode', 'acctNo'));
    }

    public function verifyNin(string $nin): array          { return $this->call('GET',  '/api/v2/verify/nin',      query: compact('nin')); }
    public function verifyBvn(string $bvn): array          { return $this->call('POST', '/api/v2/verify/bvn',      body:  ['bvn' => $bvn]); }
    public function verifyBvnFull(string $bvn, string $dob): array { return $this->call('POST', '/api/v2/verify/bvn/full', body: compact('bvn', 'dob')); }
    public function verifyTin(string $tin): array          { return $this->call('GET',  '/api/v2/verify/tin',      query: compact('tin')); }

    // =========================================================================
    // VAS
    // =========================================================================

    public function lookupElectricity(string $disco, string $meter, string $vendType = 'PREPAID'): array
    {
        return $this->call('GET', '/api/v2/vas/electricity/lookup', query: compact('disco', 'meter', 'vendType'));
    }

    public function purchaseElectricity(array $data): array  { return $this->call('POST', '/api/v2/vas/electricity/purchase', body: $data); }
    public function purchaseAirtime(array $data): array      { return $this->call('POST', '/api/v2/vas/airtime/purchase',     body: $data); }
    public function purchaseData(array $data): array         { return $this->call('POST', '/api/v2/vas/data/purchase',        body: $data); }

    public function lookupCable(string $provider, string $smartcard): array
    {
        return $this->call('GET', '/api/v2/vas/cable/lookup', query: compact('provider', 'smartcard'));
    }

    public function purchaseCable(array $data): array        { return $this->call('POST', '/api/v2/vas/cable/purchase', body: $data); }
    public function vasHistory(int $page = 1, int $perPage = 25): array
    {
        return $this->call('GET', '/api/v2/vas/history', query: ['page' => $page, 'per_page' => $perPage]);
    }

    // =========================================================================
    // INTERNALS
    // =========================================================================

    private function wirePwdMd5(string $pwd): string
    {
        if (preg_match('/^[a-f0-9]{32}$/i', $pwd)) {
            return strtolower($pwd);
        }
        return md5($pwd);
    }

    /** @param array|object $body */
    private function callHmacMint(string $method, string $path, array|object $body = []): array
    {
        if (is_object($body) && $body instanceof \stdClass && count((array) $body) === 0) {
            $rawBody = '{}';
        } else {
            $rawBody = json_encode($body, JSON_UNESCAPED_UNICODE);
        }
        $ts = (string) time();
        $nonce = bin2hex(random_bytes(16));
        $bodyHash = hash('sha256', $rawBody);
        $sts = implode("\n", [$ts, $nonce, strtoupper($method), $path, $bodyHash]);
        $sig = hash_hmac('sha256', $sts, (string) $this->apiSecret);

        $client = Http::timeout($this->timeout)
            ->acceptJson()
            ->withBody($rawBody, 'application/json')
            ->withHeaders([
                'X-Api-Version' => 'v2',
                'X-Api-Key' => $this->apiKey,
                'X-Api-Timestamp' => $ts,
                'X-Api-Nonce' => $nonce,
                'X-Api-Signature' => $sig,
            ]);

        $url = $this->baseUrl . $path;
        $response = match (strtoupper($method)) {
            'POST' => $client->post($url),
            default => throw new RuntimeException("Unsupported HMAC mint method: {$method}"),
        };

        $decoded = $response->json() ?? [];
        $decoded['_http'] = $response->status();
        return $decoded;
    }

    private function call(
        string $method,
        string $path,
        array  $query   = [],
        array  $body    = [],
        bool   $withAuth = true
    ): array {
        if (!$this->baseUrl) {
            throw new RuntimeException('NabrollApiV2: base_url not configured (check services.nabroll.base_url)');
        }

        $client = Http::timeout($this->timeout)
                      ->acceptJson()
                      ->withHeaders(['X-Api-Version' => 'v2']);

        if ($withAuth) {
            $token = $this->resolveToken();
            if ($token) {
                $client = $client->withToken($token);
            }
            if ($this->oneShotTfa) {
                $client = $client->withHeaders(['X-TFA-Code' => $this->oneShotTfa]);
                $this->oneShotTfa = null;
            }
        }

        $url = $this->baseUrl . $path;
        if ($query) {
            $url .= '?' . http_build_query(array_filter($query, fn($v) => $v !== null && $v !== ''));
        }

        $response = match ($method) {
            'GET'  => $client->get($url),
            'POST' => $client->post($url, $body),
            default => throw new RuntimeException("Unsupported HTTP method: {$method}"),
        };

        $decoded = $response->json() ?? [];
        $decoded['_http'] = $response->status();
        return $decoded;
    }

    private function resolveToken(): ?string
    {
        $bundle = Cache::get($this->cacheKey);
        return is_array($bundle) ? ($bundle['access_token'] ?? null) : null;
    }

    private function storeToken(array $res): void
    {
        if (!empty($res['data']['access_token'])) {
            $ttl = max(60, (int) ($res['data']['expires_in'] ?? 900) - 100);
            Cache::put($this->cacheKey, [
                'access_token' => $res['data']['access_token'],
                'expires_in'   => $res['data']['expires_in'] ?? 900,
            ], $ttl);
        }
    }
}
