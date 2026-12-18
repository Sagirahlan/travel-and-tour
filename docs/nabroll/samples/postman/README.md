# NABRoll API v2 — Postman pack

Two files; import both, in order:

1. `NABRoll-API-v2.postman_environment.json`  — environment with empty
   credential placeholders.
2. `NABRoll-API-v2.postman_collection.json`   — all endpoints, organized
   into folders, with auto-token-capture test scripts.

## Quick start

1. **Import** both JSON files via Postman → *File ▸ Import*.
2. Click the eye icon (top right) and **select the environment**
   `NABRoll API v2 — local`.
3. Fill in the env variables:
   - `base_url` — e.g. `https://demo.nabroll.com.ng` (no trailing slash).
   - **SPA / mobile:** `org_id`, `username`, `pwd` → run **`02b. App login`**.
   - **Integrator / server:** `api_key`, `api_secret`, `username`, `pwd` → run **`02. User login`**.
   - **User auto-login:** `api_key`, `api_secret`, `username`, `user_id` → run **`02a. User auto-login`** (no pwd).
   - **M2M only:** `api_key`, `api_secret` → run **`01. M2M login`**.
   - `tfa_code` — a fresh 6-digit code (only when running TFA-flagged calls).
   - `pwd` stays **plaintext in the env** (MD5’d before send). `api_secret` stays in the env for **HMAC signing only** — integrator login / auto-login / M2M never POST the secret.
4. Prefer **`00 - Auth → 02b. App login (SPA/mobile)`** for front-end clients
   (uses public `org_id`; never puts `api_secret` in the browser).
   - Or **`02. User login`** / **`02a. User auto-login`** when you already hold org `api_key` + `api_secret`.
   - The test script saves `access_token`, `org_id`, `user_id`, and logs `scopes`/`rbac`.
5. For TFA-gated endpoints (approve, transfer, reverse, bank-account
   approval), either:
   - run **`03. TFA verify`** first (recommended), **or**
   - keep the `X-TFA-Code: {{tfa_code}}` header set on each TFA request.
6. Schedule lifecycle: **Cancel** = Draft hard-delete; **Reject** = Pending+ soft-reject; **Approve** needs TFA.

## Folder structure

```
NABRoll API v2/
├── 00 - Auth
│   ├── 01. M2M login
│   ├── 02. User login                 (HMAC + username + pwd)
│   ├── 02a. User auto-login           (HMAC + username + userid — no pwd)
│   ├── 02b. App login (SPA/mobile)    (org_id + username + pwd — no secret)
│   ├── 03. TFA verify
│   ├── 04. Revalidate password
│   ├── 05. Refresh token
│   ├── 06. Whoami (me)
│   └── 07. Logout
├── 01 - Payments
│   ├── Bank accounts                (list / create / approve(TFA) / revoke)
│   ├── Schedules                    (list / create / read / pending / submit / approve(TFA) / cancel(Draft) / reject)
│   └── Disbursements                (list / read / requery / cancel)
├── 02 - VAS
│   ├── Electricity                  (lookup / purchase)
│   ├── Airtime                      (purchase)
│   ├── Data                         (purchase)
│   ├── Cable                        (lookup / purchase)
│   └── History
├── 03 - Verify
│   ├── Account name (NIBSS)
│   ├── NIN
│   ├── BVN (basic)
│   ├── BVN (with PII)
│   └── TIN
├── 04 - Wallets
│   ├── Balance / History
│   ├── Credit / Debit / Charge / Hold / Release
│   ├── Transfer (TFA)
│   └── Reverse  (TFA)
├── 05 - Collections (partner surface)
│   ├── List / Summary / Read
│   ├── Initiate  (POST /collections/initiate)
│   └── Verify    (POST /collections/verify)
└── 06 - Negative & security tests
    ├── Missing Bearer -> 401
    ├── Tampered token -> 401
    ├── M2M cannot transfer -> 403
    ├── Transfer without TFA -> 401
    └── Idempotency: duplicate request_ref
```

## Collection variables (auto-managed)

You **do not** set these by hand. The test scripts populate them as
responses come in:

| Variable | Set by |
| --- | --- |
| `access_token`, `expires_at` | M2M, User login, App login, TFA verify, Revalidate, Refresh |
| `user_api_key`, `user_id`, `org_id`, `org_code` | User login, App login |
| `batch_id` | Schedules ▸ Create |
| `bank_account_id` | Bank accounts ▸ List / Create |
| `disbursement_id` | Disbursements ▸ List |
| `history_id` | Wallets ▸ History |

## Conventions in the collection

* **Collection-level auth** is `Bearer {{access_token}}`. Each *Auth* request
  overrides this with no-auth so it can mint a new token.
* **TFA endpoints** include `X-TFA-Code: {{tfa_code}}` *and* assume a Bearer.
  Either is enough — but if both are present, the header wins per request.
* **Idempotency**: bodies that mutate wallet state use
  `\"request_ref\":\"<prefix>-{{$timestamp}}\"` so re-running with the same
  request yields a fresh ref. The dedicated *Idempotency* test in folder 05
  uses a fixed ref to demonstrate the dedupe path.
* **Test scripts** assert HTTP 200 + `success: true` + envelope shape on
  every request. Failures surface in Postman's "Test Results" tab.

## Running everything with Newman (CLI)

If you want to smoke-test the full v2 surface from CI:

```bash
npm install -g newman

# Integrator path (api_key + api_secret):
newman run NABRoll-API-v2.postman_collection.json \
  -e  NABRoll-API-v2.postman_environment.json \
  --env-var api_key=...   \
  --env-var api_secret=...  \
  --env-var username=... \
  --env-var pwd=...    \
  --env-var tfa_code=...    \
  --folder "00 - Auth"  \
  --folder "03 - Verify" \
  --reporters cli,htmlextra \
  --reporter-htmlextra-export reports/v2-$(date +%Y%m%d).html

# SPA path (org_code only — run 02b instead of 02):
#   --env-var org_code=ACME01 --env-var username=... --env-var pwd=...
```

Pick folders carefully — running the wallet `transfer` / `reverse` folders
against production will move money.

## Troubleshooting

| Symptom | Likely cause / fix |
| --- | --- |
| 401 on every call | Run `02. User login` or `02b. App login` first; check `base_url` (no trailing slash). |
| 401 `Password re-validation required` | Run `04. Revalidate password`. |
| 401 `TFA required` | Run `03. TFA verify` or update `tfa_code` env var. |
| 401 `Token revoked` | You ran `07. Logout` or another logout-style call. Login again. |
| 403 `Scope … not granted` | The user lacks the role; or for M2M tokens, the scope isn't in `api_v2_org_scopes`. See `../scopes.md`. |
| 404 HTML response | Route not registered. Re-check `application/config/routes.php`; for Apache, ensure mod_rewrite is on and there's an `.htaccess`. |
| `400` validation error | Inspect `data` in the response — `form_validation` errors are returned verbatim. |
