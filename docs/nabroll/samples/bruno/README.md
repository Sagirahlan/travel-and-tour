# NABRoll API v2 — Bruno collection

Open **this folder** in [Bruno](https://www.usebruno.com/) (*Open Collection*).

Complete request pack for smoke tests — Auth, Payments, VAS, Verify, Wallets, Collections, and negative cases.

## Quick start

1. Select environment **local** (or duplicate `environments/local.bru`).
2. Set `base_url`, then either:
   - **SPA/mobile:** `org_id`, `username`, `pwd` → **00 - Auth → 02b. App login**
   - **Integrator:** `api_key`, `api_secret`, `username`, `pwd` → **02. User login** (secret used only to HMAC-sign headers)
   - **User auto-login:** `api_key`, `api_secret`, `username`, `user_id` → **02a. User auto-login** (HMAC + username/userid; no pwd)
   - **M2M:** `api_key`, `api_secret` → **01. M2M login** (HMAC headers; body `{}`)
   - Keep `pwd` / `api_secret` as **local env only**. Pre-request scripts MD5 `pwd` and HMAC-sign mint with `crypto-js` — neither plaintext password nor apiSecret is POSTed on integrator/M2M/auto-login mint.
3. Login scripts write `access_token` (and resource ids) into the active environment.
4. For TFA-gated calls, set `tfa_code` and run **03. TFA verify** (or send `X-TFA-Code`).

## Folder map

| Folder | Coverage |
|--------|----------|
| `00 - Auth` | m2m, user login, user-auto-login, app-login, TFA, revalidate, refresh, me, logout |
| `01 - Payments` | bank accounts (+ **balance**), schedules (+ **items**), disbursements, org helpers |
| `02 - VAS` | electricity, airtime, data, cable, history |
| `03 - Verify` | account-name, NIN, BVN, TIN, NUBAN |
| `04 - Wallets` | balance, history, credit/debit/charge/hold/release, transfer, reverse |
| `05 - Collections` | list, summary, read, initiate, verify |
| `06 - Negative & security tests` | 401/403 / idempotency smoke cases |

## Useful env vars

Auto-filled by scripts where possible: `access_token`, `org_id`, `user_id`, `batch_id`, `bank_account_id`, `disbursement_id`, `history_id`, `transaction_ref`.

Set for samples: `bank_code`, `acct_no`, `phone`, `tfa_code`, `nin` / `bvn` / `tin` as needed.

## Regenerate from Postman

```bash
python docs/api-v2/bruno/_gen_from_postman.py
```

That rebuilds Auth/Payments/VAS/Verify/Wallets/negatives from the Postman JSON. Hand-maintained extras (bank balance, collections, org helpers, schedule items, NUBAN) must be re-added afterward if you wipe the tree.

Normative API docs: [`../README.md`](../README.md) · Postman twin: [`../postman/`](../postman/).
