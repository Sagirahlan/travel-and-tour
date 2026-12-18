# NABRoll API v2 — Client SDK Documentation

> Version: 1.1.0 · Last updated: 2026-12-04

---

## Table of Contents

1. [Overview](#overview)
2. [Authentication Flow](#authentication-flow)
3. [Available SDKs](#available-sdks)
   - [CodeIgniter 3 (PHP)](#codeigniter-3-php)
   - [Laravel 12 (PHP)](#laravel-12-php)
   - [Node.js (JavaScript)](#nodejs-javascript)
   - [C# / ASP.NET](#c--aspnet)
4. [Endpoint Reference](#endpoint-reference)
   - [Auth](#auth)
   - [Collections](#collections)
   - [Organisations](#organisations)
   - [Banks](#banks)
   - [Settlements](#settlements)
   - [Account](#account)
   - [Client Wallets](#client-wallets)
   - [Payments — Bank Accounts](#payments--bank-accounts)
   - [Payments — Schedules & Items](#payments--schedules--items)
   - [Payments — Disbursements](#payments--disbursements)
   - [Wallets](#wallets)
   - [Verify](#verify)
   - [VAS (Value-Added Services)](#vas-value-added-services)
5. [Error Handling](#error-handling)
6. [Token & TFA Guide](#token--tfa-guide)
7. [Scope Reference](#scope-reference)

---

## Overview

NABRoll API v2 is a JWT-authenticated REST API covering:

| Domain | Description |
|--------|-------------|
| Auth | Login (user HMAC / user-auto-login / app-login / M2M), TFA, token rotation, logout |
| Collections | Inbound payment collections reporting |
| Organisations | Org profile, sub-orgs, banks, payment methods |
| Banks | Nigerian bank directory lookup |
| Settlements | Settlement run records and splits |
| Account | User self-service (profile, password, TFA) |
| Client Wallets | Virtual account management |
| Payments | Bulk disbursements: bank accounts, schedules, line items |
| Wallets | Multi-currency internal wallet operations |
| Verify | Account-name, BVN, NIN, TIN, NUBAN validation |
| VAS | Electricity, airtime, data, cable TV |

**Base URL**: `https://your-nabroll-host.com/api/v2`

**All requests** (except login/m2m) require:
```
Authorization: Bearer <jwt>
Content-Type: application/json
```

---

## Authentication Flow

```
                   ┌──────────────┐
                   │  POST /auth/ │
                   │  login  (1)  │
                   └──────┬───────┘
                          │ returns Bearer JWT (tfa not yet elevated)
                          ▼
               ┌──────────────────────┐
               │  POST /auth/         │
               │  tfa-verify  (2)     │  ← required for sensitive ops
               └──────┬───────────────┘
                      │ returns TFA-elevated JWT
                      ▼
             ┌─────────────────────┐
             │  Call any endpoint  │
             │  with Bearer JWT    │
             └─────────────────────┘
                      │
              (token expires in 15 min)
                      ▼
             ┌─────────────────────┐
             │  POST /auth/refresh │  ← SDK does this automatically
             └─────────────────────┘
```

**Integrator mint (HMAC — secret never POSTed)**:
```
X-Api-Key + X-Api-Timestamp + X-Api-Nonce + X-Api-Signature
POST /auth/login            body { username, pwd=md5 }     → user JWT
POST /auth/user-auto-login  body { username, userid }      → user JWT (no pwd)
POST /auth/m2m              body {}                        → m2m JWT
```
M2M tokens cannot call user-only endpoints (payments approval, wallet mutations, VAS purchases).
User auto-login skips password; TFA is still required later via `/auth/tfa-verify` for approvals.

**Password re-validation gate** (24 h):
Every user token carries a `prv` (password-revalidated-at) timestamp. If the gap exceeds 24 hours, the server returns `401 Password re-validation required`. Fix: call `POST /auth/revalidate-password` with the user's current password.

---

## Available SDKs

### CodeIgniter 3 (PHP)

**File**: `docs/samples/ci3_libraries/Nabroll_api_v2.php`  
**Place in**: `application/libraries/Nabroll_api_v2.php`  
**Config file** (optional): `application/config/nabroll_api_v2.php`

```php
<?php
// application/config/nabroll_api_v2.php
$config['nabroll_api_v2'] = [
    'base_url'    => 'https://your-nabroll-host.com',
    'api_key'     => 'YOUR_ORG_API_KEY',
    'api_secret'  => 'YOUR_ORG_API_SECRET',
    'timeout'     => 30,
    'verify_ssl'  => true,
    'auto_refresh'=> true,  // auto-refresh token 60s before expiry
];
```

```php
// In a controller
$this->load->library('nabroll_api_v2');

// OR configure at runtime:
$this->nabroll_api_v2->configure([
    'base_url'   => 'https://your-nabroll-host.com',
    'api_key'    => 'YOUR_KEY',
    'api_secret' => 'YOUR_SECRET',
]);

// M2M login (HMAC mint — api_secret never POSTed)
$this->nabroll_api_v2->loginM2M();

// User login (HMAC + md5 pwd)
$result = $this->nabroll_api_v2->loginUser('alice', 'P@ssw0rd!');

// Or auto-login without password when userid is known
// $this->nabroll_api_v2->loginUserAuto('alice', 42);
if ($result['data']['tfa_required_next']) {
    $this->nabroll_api_v2->verifyTfa('123456');
}

// Access any endpoint
$balance      = $this->nabroll_api_v2->walletBalance();
$collections  = $this->nabroll_api_v2->listCollections(['from' => '2025-01-01'], 1, 50);
$banks        = $this->nabroll_api_v2->listBanks(['type' => 'Commercial']);
$nuban        = $this->nabroll_api_v2->verifyNuban('044', '0123456789');

// Sensitive operation (TFA required)
$this->nabroll_api_v2->setOneShotTfa('654321');
$transfer = $this->nabroll_api_v2->walletTransfer([
    'to_org_id'         => 42,
    'currency_code'     => 'NGN',
    'amount'            => 50000,
    'financial_service' => 'Wallet Transfer Out',
    'request_ref'       => 'REF-' . uniqid(),
]);

// Check response
if ($transfer['success']) {
    echo $transfer['message'];
} else {
    echo 'Error: ' . $transfer['message'] . ' (HTTP ' . $transfer['_http'] . ')';
}
```

**Token storage**: CI Session (key: `_nabroll_api_v2`). Tokens are automatically refreshed 60 s before expiry when `auto_refresh = true`.

---

### Laravel 12 (PHP)

**File**: `docs/samples/laravel12/NabrollApiV2.php`  
**Place in**: `app/Services/NabrollApiV2.php`

**Setup**:

```php
// config/services.php
'nabroll' => [
    'base_url'   => env('NABROLL_BASE_URL'),
    'api_key'    => env('NABROLL_API_KEY'),
    'api_secret' => env('NABROLL_API_SECRET'),
    'timeout'    => env('NABROLL_TIMEOUT', 30),
    'cache_ttl'  => env('NABROLL_CACHE_TTL', 800),
],
```

```php
// app/Providers/AppServiceProvider.php
use App\Services\NabrollApiV2;

$this->app->singleton(NabrollApiV2::class);
```

```php
// In any service / controller
use App\Services\NabrollApiV2;

class PayrollController extends Controller {
    public function __construct(private NabrollApiV2 $nabroll) {}

    public function index() {
        $this->nabroll->loginM2M();

        $collections = $this->nabroll->listCollections(
            filters: ['from' => '2025-01-01', 'to' => '2025-12-31'],
            page: 1, perPage: 100
        );

        $settlement = $this->nabroll->readSettlement('STLMNT-2025-001');
        return response()->json($settlement);
    }

    public function approvePayroll(string $batchId) {
        $this->nabroll->loginUser(auth()->user()->nabroll_username, request('password'));
        $this->nabroll->verifyTfa(request('tfa_code'));

        return $this->nabroll->approveSchedule($batchId);
    }
}
```

**Token storage**: Laravel Cache (default driver). TTL = `cache_ttl` seconds. In production use Redis or database cache driver for token sharing across processes.

---

### Node.js (JavaScript)

**File**: `docs/samples/nodejs/nabroll-api-v2.js`  
**Install**: `npm install axios`

```javascript
const NabrollApiV2 = require('./nabroll-api-v2');

const nabroll = new NabrollApiV2({
  baseUrl:   process.env.NABROLL_BASE_URL,
  apiKey:    process.env.NABROLL_API_KEY,
  apiSecret: process.env.NABROLL_API_SECRET,
  timeout:   30_000,
});

// ─── M2M (background jobs / cron) ────────────────────────────────────────────
async function syncCollections() {
  await nabroll.loginM2M();
  const result = await nabroll.listCollections({ from: '2025-01-01' }, 1, 100);
  console.log(`Total: ${result.data?.total}`);
  return result.data?.items ?? [];
}

// ─── User-context (web request handler) ─────────────────────────────────────
async function processApproval(username, password, tfaCode, batchId) {
  await nabroll.loginUser(username, password);
  await nabroll.verifyTfa(tfaCode);
  return nabroll.approveSchedule(batchId);
}

// ─── Custom Redis token store (recommended for production) ──────────────────
const redis = require('ioredis').createClient();

const nabrollProd = new NabrollApiV2({
  baseUrl:   process.env.NABROLL_BASE_URL,
  apiKey:    process.env.NABROLL_API_KEY,
  apiSecret: process.env.NABROLL_API_SECRET,
  tokenStore: {
    async get()            { return redis.get('nabroll:token'); },
    async set(token, ttl)  { await redis.setex('nabroll:token', ttl, token); },
    async del()            { await redis.del('nabroll:token'); },
  },
});

// ─── TypeScript type hint for IntelliSense ───────────────────────────────────
// If using TypeScript, declare as:
//   const nabroll: InstanceType<typeof NabrollApiV2> = new NabrollApiV2({...});
```

**Response shape** (all methods return a Promise):
```javascript
{
  success:  true,
  status:   'SUCCESSFUL',
  code:     '00',
  message:  'Bank not found',
  data:     { … },
  _http:    404,
}
```

**Token storage**: In-memory by default. Provide a custom `tokenStore` for Redis/DynamoDB in serverless or multi-process deployments.

---

### C# / ASP.NET

**File**: `docs/samples/dotnet/NabrollApiV2Client.cs`  
**Namespace**: `Nabroll.ApiV2`

**Setup**:

```csharp
// Program.cs
builder.Services.Configure<NabrollApiOptions>(
    builder.Configuration.GetSection("NabrollApi"));
builder.Services.AddHttpClient<NabrollApiV2Client>();
builder.Services.AddSingleton<NabrollTokenStore>();

// appsettings.json
{
  "NabrollApi": {
    "BaseUrl":        "https://your-nabroll-host.com",
    "ApiKey":         "YOUR_ORG_API_KEY",
    "ApiSecret":      "YOUR_ORG_API_SECRET",
    "TimeoutSeconds": 30
  }
}
```

```csharp
// In a service (DI via constructor)
public class PayrollService(NabrollApiV2Client nabroll)
{
    public async Task<NabrollResponse> GetBalanceAsync()
    {
        await nabroll.LoginM2MAsync();
        return await nabroll.WalletBalanceAsync("NGN");
    }

    public async Task<NabrollResponse> ApproveAsync(string batchId, string password, string tfaCode)
    {
        await nabroll.LoginUserAsync("alice", password);
        await nabroll.VerifyTfaAsync(tfaCode);
        return await nabroll.ApproveScheduleAsync(batchId);
    }

    public async Task<NabrollResponse> TransferWithOneShotTfa(string tfaCode, object transferData)
    {
        // No full token rotation — just pass TFA code on this request
        nabroll.SetOneShotTfa(tfaCode);
        return await nabroll.WalletTransferAsync(transferData);
    }
}
```

**Parsing response data**:
```csharp
var res = await nabroll.WalletBalanceAsync();
if (res.Success)
{
    // Data is a JsonElement
    decimal balance = res.Data.GetProperty("balance_available_ngn").GetDecimal();
}
else
{
    logger.LogError("NABRoll error {Code}: {Message}", res.Code, res.Message);
}
```

**Token storage**: `NabrollTokenStore` is registered as a singleton and holds the token in memory. For distributed deployments, replace `NabrollTokenStore` with an `IDistributedCache`-backed implementation.

---

## Endpoint Reference

### Auth

| Method | Path | SDK Method | Notes |
|--------|------|-----------|-------|
| POST | `/auth/login` | `loginUser(username, pwd)` | HMAC mint; `pwd` as md5 hex; TFA still required |
| POST | `/auth/user-auto-login` | `loginUserAuto(username, userId)` | HMAC mint; no password; same user JWT shape |
| POST | `/auth/m2m` | `loginM2M()` | HMAC mint; org-level M2M token |
| POST | `/auth/tfa-verify` | `verifyTfa(code)` | 6-digit TOTP; elevates token for 10 min |
| POST | `/auth/revalidate-password` | `revalidatePassword(pwd)` | Resets 24-hour `prv` gate |
| POST | `/auth/refresh` | `refresh()` | Rotate to fresh token |
| POST | `/auth/logout` | `logout()` | Revoke token |
| GET | `/auth/me` | `me()` | Echo claims + scopes |

---

### Collections

| Method | Path | SDK Method | Required Scope | Auth |
|--------|------|-----------|----------------|------|
| GET | `/collections` | `listCollections(filters, page, perPage)` | `collections.list` | user+m2m |
| GET | `/collections/summary` | `collectionsSummary(from, to)` | `collections.summary` | user+m2m |
| GET | `/collections/{id}` | `readCollection(id)` | `collections.read` | user+m2m |

**Filters for `listCollections`**: `from` (YYYY-MM-DD), `to`, `status`, `channel` (cards\|bank\|transfer\|wallet\|qr\|ussd\|biller\|pos\|mobile_money), `pay_ref`, `payer_name`

**Summary response example**:
```json
{
  "data": {
    "totals": {
      "total_count": "1240",
      "total_amount": "18750000.00",
      "total_cards": "4200000.00",
      "total_transfer": "9500000.00"
    },
    "by_status": [
      { "status": "SUCCESSFUL", "count": "1100", "amount": "17500000.00" },
      { "status": "PENDING",    "count": "80",   "amount": "900000.00" }
    ]
  }
}
```

---

### Organisations

| Method | Path | SDK Method | Required Scope | Auth |
|--------|------|-----------|----------------|------|
| GET | `/org/profile` | `orgProfile()` | `org.profile.read` | user+m2m |
| GET | `/org/sub-orgs` | `orgSubOrgs()` | `org.sub-orgs.list` | user+m2m |
| GET | `/org/payment-methods` | `orgPaymentMethods()` | `org.payment-methods.list` | user+m2m |
| GET | `/org/banks` | `orgBanks()` | `org.banks.list` | user+m2m |

> **Security**: Profile is an allowlist (identity, contacts, settlement account, callback). Charges, balances, credentials, KYC extras, collection comms, settlement-split config, and preference blobs are never returned.

---

### Banks

| Method | Path | SDK Method | Required Scope | Auth |
|--------|------|-----------|----------------|------|
| GET | `/banks` | `listBanks(filters, page, perPage)` | `banks.list` | user+m2m |
| GET | `/banks/{bank_code}` | `readBank(bankCode)` | `banks.list` | user+m2m |

**Filters**: `type` (Commercial\|Microfinance\|Others), `nibss_enable` (0\|1), `search` (partial name or code)

---

### Settlements

| Method | Path | SDK Method | Required Scope | Auth |
|--------|------|-----------|----------------|------|
| GET | `/settlements` | `listSettlements(filters, page, perPage)` | `settlements.list` | user+m2m |
| GET | `/settlements/{id}` | `readSettlement(id)` | `settlements.read` | user+m2m |

**Filters**: `from`, `to`, `status`, `is_paid` (0\|1)  
**Detail** includes `splits[]` array of split breakdowns.

---

### Account

| Method | Path | SDK Method | Required Scope | Auth |
|--------|------|-----------|----------------|------|
| GET | `/account/profile` | `accountProfile()` | `account.profile.read` | user only |
| POST | `/account/profile` | `updateAccountProfile(data)` | `account.profile.update` | user only |
| POST | `/account/change-password` | `changePassword(curr, new)` | `account.change-password` | user+TFA |
| GET | `/account/tfa-status` | `tfaStatus()` | _(none)_ | user only |

**Updatable fields**: `fulname`, `theme`, `user_preferences_json`  
**Stripped fields**: `pwd`, `tfa_secret`, `user_api_key`, `pwd_reset_*`

---

### Client Wallets

| Method | Path | SDK Method | Required Scope | Auth |
|--------|------|-----------|----------------|------|
| GET | `/client-wallets` | `listClientWallets(page, perPage)` | `client-wallets.list` | user+m2m |
| POST | `/client-wallets` | `createClientWallet(data)` | `client-wallets.create` | user only |
| GET | `/client-wallets/{id}` | `readClientWallet(id)` | `client-wallets.read` | user+m2m |
| GET | `/client-wallets/{id}/history` | `clientWalletHistory(id, filters, page, perPage)` | `client-wallets.history` | user+m2m |

**Create fields**: `fname`\*, `surname`\*, `mobile`\*, `cprovider_id`\* (required), `mname`, `email`, `sex`, `dob`  
**History filters**: `from`, `to`, `status`, `transaction_type`

---

### Payments — Bank Accounts

| Method | Path | SDK Method | Required Scope | Auth |
|--------|------|-----------|----------------|------|
| GET | `/payments/bank-accounts` | `listBankAccounts(page, perPage)` | `payment.bank-accounts.list` | user |
| POST | `/payments/bank-accounts` | `createBankAccount(data)` | `payment.bank-accounts.create` | user |
| POST | `/payments/bank-accounts/{id}/approve` | `approveBankAccount(id)` | `payment.bank-accounts.approve` | user+TFA |
| POST | `/payments/bank-accounts/{id}/revoke` | `revokeBankAccount(id)` | `payment.bank-accounts.revoke` | user |
| GET | `/payments/payment-methods` | `listPaymentMethods()` | `payment.methods.list` | user |

**Create fields**: `acctNo`\*, `bankCode`\*, `acctName`\*, `remark`

---

### Payments — Schedules & Items

| Method | Path | SDK Method | Required Scope | Auth |
|--------|------|-----------|----------------|------|
| GET | `/payments/schedules` | `listSchedules(page, perPage, status)` | `payment.schedule.list` | user |
| POST | `/payments/schedules` | `createSchedule(data)` | `payment.schedule.create` | user |
| GET | `/payments/schedules/{id}` | `readSchedule(batchId)` | `payment.schedule.read` | user |
| GET | `/payments/schedules/pending` | `pendingSchedules()` | `payment.schedule.pending.list` | user |
| POST | `/payments/schedules/{id}/submit` | `submitSchedule(batchId)` | `payment.schedule.submit` | user |
| POST | `/payments/schedules/{id}/approve` | `approveSchedule(batchId)` | `payment.schedule.approve` | user+TFA |
| POST | `/payments/schedules/{id}/cancel` | `cancelSchedule(batchId)` | `payment.schedule.cancel` | user (Draft hard-delete only) |
| POST | `/payments/schedules/{id}/reject` | `rejectSchedule(batchId, reason, itemIds?)` | `payment.schedule.reject` | user (Pending+ soft reject) |
| GET | `/payments/schedules/{id}/items` | `listScheduleItems(batchId, page, perPage)` | `payment.schedule.items.list` | user |
| POST | `/payments/schedules/{id}/items` | `addScheduleItem(batchId, data)` | `payment.schedule.items.create` | user |
| POST | `/payments/schedules/{id}/items/{itemId}/delete` | `deleteScheduleItem(batchId, itemId)` | `payment.schedule.items.delete` | user |

**Create schedule fields**: `scheduleTitle`\*, `debitRemark`, `debitAcctNo`\*, `debitBankCode`\*, `paymentMethod`\*  
**Add item fields**: `fulname`\*, `paid_bank_code`\*, `paid_bank`\*, `acct_no`\*, `amount`\*, `emp_id`, `gross`, `allowance`, `deduction`

---

### Payments — Disbursements

| Method | Path | SDK Method | Required Scope | Auth |
|--------|------|-----------|----------------|------|
| GET | `/payments/disbursements` | `listDisbursements(page, perPage, status)` | `payment.disbursement.list` | user |
| GET | `/payments/disbursements/{id}` | `readDisbursement(id)` | `payment.disbursement.read` | user |
| POST | `/payments/disbursements/{id}/requery` | `requeryDisbursement(id)` | `payment.disbursement.requery` | user |
| POST | `/payments/disbursements/{id}/cancel` | `cancelDisbursement(id)` | `payment.disbursement.cancel` | user |

---

### Wallets

| Method | Path | SDK Method | Required Scope | Auth |
|--------|------|-----------|----------------|------|
| GET | `/wallets/balance` | `walletBalance(currency)` | `wallet.balance.read` | user+m2m |
| GET | `/wallets/history` | `walletHistory(filters, limit, offset)` | `wallet.history.read` | user+m2m |
| GET | `/wallets/financial-services` | `walletFinancialServices()` | `wallet.financial-services.list` | user+m2m |
| POST | `/wallets/credit` | `walletCredit(data)` | `wallet.credit` | user |
| POST | `/wallets/debit` | `walletDebit(data)` | `wallet.debit` | user |
| POST | `/wallets/charge` | `walletCharge(data)` | `wallet.charge` | user |
| POST | `/wallets/hold` | `walletHold(data)` | `wallet.hold` | user |
| POST | `/wallets/release` | `walletRelease(data)` | `wallet.release` | user |
| POST | `/wallets/transfer` | `walletTransfer(data)` | `wallet.transfer` | user+TFA |
| POST | `/wallets/reverse` | `walletReverse(data)` | `wallet.reverse` | user+TFA |

**History filters**: `currency` (NGN\|USD), `is_credit` (0\|1), `financial_service`, `fin_service_id`, `status` (Pending\|Successful\|Failed\|Reversed), `balance_type` (wallet\|available\|unsettled), `from`, `to`

---

### Verify

| Method | Path | SDK Method | Required Scope | Auth |
|--------|------|-----------|----------------|------|
| GET | `/verify/account-name?bankCode=&acctNo=` | `verifyAccountName(bankCode, acctNo)` | `verify.account-name` | user+m2m |
| GET | `/verify/nuban?bankCode=&acctNo=` | `verifyNuban(bankCode, acctNo)` | `verify.nuban` | user+m2m |
| GET | `/verify/nin?nin=` | `verifyNin(nin)` | `verify.nin` | user+m2m |
| POST | `/verify/bvn` | `verifyBvn(bvn)` | `verify.bvn` | user+m2m |
| POST | `/verify/bvn/full` | `verifyBvnFull(bvn, dob)` | `verify.bvn.with-details` | user+m2m |
| GET | `/verify/tin?tin=` | `verifyTin(tin)` | `verify.tin` | user+m2m |

> `verify.bvn.with-details` must be explicitly granted in `api_v2_org_scopes` — it returns full PII (DOB, address, photo).

**NUBAN response**:
```json
{
  "data": {
    "valid":       true,
    "result_code": 1,
    "message":     "Valid NUBAN",
    "bank_code":   "044",
    "acct_no":     "0123456789"
  }
}
```

---

### VAS (Value-Added Services)

| Method | Path | SDK Method | Required Scope | Auth |
|--------|------|-----------|----------------|------|
| GET | `/vas/electricity/lookup` | `lookupElectricity(disco, meter, vendType)` | `vas.electricity.lookup` | user+m2m |
| POST | `/vas/electricity/purchase` | `purchaseElectricity(data)` | `vas.electricity.purchase` | user |
| POST | `/vas/airtime/purchase` | `purchaseAirtime(data)` | `vas.airtime.purchase` | user |
| POST | `/vas/data/purchase` | `purchaseData(data)` | `vas.data.purchase` | user |
| GET | `/vas/cable/lookup` | `lookupCable(provider, smartcard)` | `vas.cable.lookup` | user+m2m |
| POST | `/vas/cable/purchase` | `purchaseCable(data)` | `vas.cable.purchase` | user |
| GET | `/vas/history` | `vasHistory(page, perPage)` | `vas.history.list` | user |

---

## Error Handling

All responses follow the same envelope:

```json
{
  "success": false,
  "status":  "INVALID",
  "code":    "03",
  "message": "Scope \"wallet.transfer\" not granted",
  "data":    {}
}
```

| HTTP Code | Meaning |
|-----------|---------|
| 200 | Success |
| 400 | Bad request / validation error |
| 401 | Missing/expired/invalid token, or `prv` gate expired |
| 403 | Scope not granted, account inactive, or M2M token on user-only endpoint |
| 404 | Resource not found |
| 405 | Method not allowed |
| 410 | Deprecated endpoint |
| 422 | Business rule violation (e.g. schedule not in Draft) |
| 500 | Server error |

**Common 401 reasons**:

| `message` | Fix |
|-----------|-----|
| `Password re-validation required` | Call `revalidatePassword()` / `POST /auth/revalidate-password` |
| `TFA required for this action` | Call `verifyTfa()` or `setOneShotTfa()` |
| `Token expired` | Call `refresh()` (SDKs do this automatically) |
| `Invalid user session` | Re-login |

---

## Token & TFA Guide

### Token Lifecycle (15 minutes)

```
Login → token issued (tfa = 0, prv = now)
     ↓
TFA verify → token replaced (tfa = now, valid for 10 min)
     ↓
< 15 min → auto-refresh (SDK handles this)
     ↓
> 24 h since pwd → revalidatePassword() required
     ↓
Logout → token revoked
```

### TFA Elevation Options

**Option A — Full elevation** (new token, 10-min TFA window):
```php
$nabroll->verifyTfa('123456');
$nabroll->approveSchedule('BATCH-001');   // TFA valid for 10 min
$nabroll->walletTransfer([...]);          // TFA still valid
```

**Option B — One-shot** (no token rotation, single request only):
```php
$nabroll->setOneShotTfa('123456');
$nabroll->approveSchedule('BATCH-001');   // TFA code consumed here
// next call will fail if it also needs TFA
```

---

## Scope Reference

Scopes are hierarchical: `payment.*` grants all `payment.foo.bar` sub-scopes.

| Scope | Description | Token Type |
|-------|-------------|------------|
| `collections.list` | List collections | user+m2m |
| `collections.summary` | Aggregated stats | user+m2m |
| `collections.read` | Single collection | user+m2m |
| `org.profile.read` | Org profile | user+m2m |
| `org.sub-orgs.list` | Sub-orgs | user+m2m |
| `org.payment-methods.list` | Payment methods | user+m2m |
| `org.banks.list` | Org profiled banks | user+m2m |
| `banks.list` | Bank directory | user+m2m |
| `settlements.list` | Settlement runs | user+m2m |
| `settlements.read` | Settlement detail | user+m2m |
| `account.profile.read` | Own user profile | user only |
| `account.profile.update` | Update profile | user only |
| `account.change-password` | Change password | user+TFA |
| `client-wallets.list` | List client wallets | user+m2m |
| `client-wallets.create` | Create client wallet | user only |
| `client-wallets.read` | Read client wallet | user+m2m |
| `client-wallets.history` | Wallet history | user+m2m |
| `payment.bank-accounts.list` | List bank accounts | user |
| `payment.bank-accounts.create` | Create bank account | user |
| `payment.bank-accounts.approve` | Approve bank account | user+TFA |
| `payment.bank-accounts.revoke` | Revoke bank account | user |
| `payment.methods.list` | Payment methods | user |
| `payment.schedule.list` | List schedules | user |
| `payment.schedule.create` | Create schedule | user |
| `payment.schedule.read` | Read schedule | user |
| `payment.schedule.pending.list` | Pending schedules | user |
| `payment.schedule.submit` | Submit for approval | user |
| `payment.schedule.approve` | Approve schedule | user+TFA |
| `payment.schedule.cancel` | Cancel Draft schedule (hard-delete) | user |
| `payment.schedule.reject` | Reject Pending schedule / items | user |
| `payment.schedule.items.list` | List items | user |
| `payment.schedule.items.create` | Add item | user |
| `payment.schedule.items.delete` | Delete item (Draft only) | user |
| `payment.disbursement.list` | List disbursements | user |
| `payment.disbursement.read` | Read disbursement | user |
| `payment.disbursement.requery` | Re-query disbursement | user |
| `payment.disbursement.cancel` | Cancel disbursement | user |
| `wallet.balance.read` | Balance | user+m2m |
| `wallet.history.read` | History | user+m2m |
| `wallet.financial-services.list` | Service catalog | user+m2m |
| `wallet.credit` | Credit | user |
| `wallet.debit` | Debit | user |
| `wallet.charge` | Charge fee | user |
| `wallet.hold` | Hold funds | user |
| `wallet.release` | Release hold | user |
| `wallet.transfer` | Transfer (TFA) | user+TFA |
| `wallet.reverse` | Reverse (TFA) | user+TFA |
| `verify.account-name` | NIBSS name enquiry | user+m2m |
| `verify.nuban` | Local NUBAN validation | user+m2m |
| `verify.nin` | NIN verification | user+m2m |
| `verify.bvn` | BVN basic | user+m2m |
| `verify.bvn.with-details` | BVN full PII | user+m2m |
| `verify.tin` | TIN lookup | user+m2m |
| `vas.electricity.lookup` | Electricity lookup | user+m2m |
| `vas.electricity.purchase` | Vend electricity | user |
| `vas.airtime.purchase` | Airtime recharge | user |
| `vas.data.purchase` | Data bundle | user |
| `vas.cable.lookup` | Cable TV lookup | user+m2m |
| `vas.cable.purchase` | Cable subscription | user |
| `vas.history.list` | VAS history | user |

> Scopes are granted via `menu_roles` → `vw_api_v2_user_scopes` for user tokens, and via `api_v2_org_scopes` for M2M tokens.
