# Steadfast Tech API Contract

Base URL: `http://travel-and-tour.test/api`
Auth: `Authorization: Bearer <sanctum-token>` on every route except login and signed document downloads.
Content type: `application/json` (uploads use `multipart/form-data`).
Currency: NGN. Money is returned as numbers with 2 decimals (e.g. `3500000.00`).
Dates: ISO-8601 (`2026-11-26T10:00:00.000000Z`), date-only fields as `YYYY-MM-DD`.

## Standard shapes

### User
```json
{
  "id": 1,
  "name": "Amina Bello",
  "email": "manager@steadfasttech.test",
  "phone": "+234 803 000 0001",
  "role": "manager",
  "is_active": true,
  "last_login_at": "2026-11-26T08:00:00.000000Z"
}
```

### PackageType
```json
{
  "id": 1,
  "code": "UMR",
  "name": "Umrah",
  "slug": "umrah",
  "country": "Saudi Arabia",
  "airline_id": 2,
  "airline": { "id": 2, "name": "Emirates", "iata_code": "EK" },
  "hotel_id": 1,
  "hotel": { "id": 1, "name": "Swissotel Al Maqam", "city": "Makkah" },
  "trip_type": "round_trip",
  "tagline": "A sacred journey, handled with care",
  "description": "Return flights, visa, hotels near the Haram and guided ziyarah.",
  "base_price": 3500000.00,
  "low_season_multiplier": 0.90,
  "high_season_multiplier": 1.15,
  "peak_season_multiplier": 1.30,
  "slot_limit": 40,
  "slots_taken": 8,
  "slots_remaining": 32,
  "duration_days": 10,
  "icon": "moon",
  "accent_color": "#0F6B5C",
  "is_active": true
}
```

### Client
```json
{
  "id": 12,
  "name": "Fatima Abubakar",
  "phone": "+234 806 111 2222",
  "email": "fatima@example.com",
  "nin": "NIN-88392011",
  "id_type": "NIN",
  "id_number": "NIN-88392011",
  "date_of_birth": "1991-04-12",
  "gender": "female",
  "address": "12 Ahmadu Bello Way, Kaduna",
  "next_of_kin": {
    "name": "Hauwa Abubakar",
    "phone": "+234 806 333 4444",
    "relationship": "Sister",
    "address": "7 Sultan Road, Kaduna"
  },
  "notes": null,
  "booking_count": 1,
  "total_spent": 3100000.00,
  "outstanding": 3900000.00,
  "latest_booking": { "...Booking": true },
  "staff": { "id": 2, "name": "Tunde Okafor" },
  "created_at": "2026-11-20T10:00:00.000000Z"
}
```

### Booking
```json
{
  "id": 31,
  "reference": "VD-26-0031",
  "tag_number": "UMR-26-0001",
  "tag_issued_at": "2026-11-20T10:12:00.000000Z",
  "status": "active",
  "status_label": "Active",
  "client": { "...Client": true },
  "package": { "...PackageType": true },
  "airline_id": 2,
  "airline": { "id": 2, "name": "Emirates", "iata_code": "EK" },
  "hotel_id": 1,
  "hotel": { "id": 1, "name": "Swissotel Al Maqam", "city": "Makkah" },
  "trip_type": "round_trip",
  "staff": { "id": 2, "name": "Tunde Okafor" },
  "travellers_count": 2,
  "per_person_price": 3500000.00,
  "season": "regular",
  "season_multiplier": 1.00,
  "total_amount": 7000000.00,
  "amount_paid": 3100000.00,
  "balance": 3900000.00,
  "deposit_percent": 30,
  "minimum_deposit": 2100000.00,
  "deposit_paid": true,
  "progress_percent": 44,
  "departure_date": "2027-02-14",
  "return_date": "2027-02-24",
  "visa_status": "submitted",
  "flight_status": "booked",
  "hotel_status": "confirmed",
  "notes": null,
  "payments": [{ "...Payment": true }],
  "documents": [{ "...Document": true }],
  "reminders": [{ "...Reminder": true }],
  "travel_updates": [{ "...TravelUpdate": true }],
  "created_at": "2026-11-20T10:00:00.000000Z"
}
```
`status` is one of `awaiting_deposit`, `active`, `paid`, `cancelled`, `refunded`.
`season` is one of `low`, `regular`, `high`, `peak`.
`visa_status` is one of `pending`, `submitted`, `approved`, `rejected`.
`flight_status` is one of `pending`, `booked`, `ticketed`, `flown`.
`hotel_status` is one of `pending`, `reserved`, `confirmed`.
`airline` and `hotel` are the per-booking selections and are `null` when unset.
`trip_type` is `one_way`, `round_trip`, or `null`.

### Payment
```json
{
  "id": 41,
  "receipt_number": "RCP-26-000041",
  "type": "deposit",
  "amount": 2100000.00,
  "method": "transfer",
  "reference": "GTB-90211",
  "paid_at": "2026-11-20T10:10:00.000000Z",
  "notes": null,
  "booking_id": 31,
  "client_id": 12,
  "staff": { "id": 2, "name": "Tunde Okafor" },
  "created_at": "2026-11-20T10:10:00.000000Z"
}
```
`type` is one of `deposit`, `instalment`, `refund`.
`method` is one of `cash`, `transfer`, `card`, `pos`, `ussd`.

### Document
```json
{
  "id": 5,
  "type": "passport",
  "original_name": "fatima-passport.jpg",
  "mime_type": "image/jpeg",
  "size": 245120,
  "download_url": "http://travel-and-tour.test/api/documents/5/download?expires=...&signature=...",
  "uploaded_by": { "id": 2, "name": "Tunde Okafor" },
  "created_at": "2026-11-20T10:20:00.000000Z"
}
```

### Reminder
```json
{
  "id": 3,
  "channel": "whatsapp",
  "message": "Dear Fatima, your Steadfast Tech balance of ₦3,900,000.00 is due...",
  "status": "queued",
  "sent_at": null,
  "share_url": "https://wa.me/2348061112222?text=...",
  "client": { "id": 12, "name": "Fatima Abubakar", "phone": "+234 806 111 2222" },
  "booking": { "id": 31, "tag_number": "UMR-26-0001" },
  "created_by": { "id": 1, "name": "Amina Bello" },
  "created_at": "2026-11-25T09:00:00.000000Z"
}
```
`channel` is `sms` or `whatsapp`. `status` is `queued`, `sent`, `failed`.

### TravelUpdate
```json
{
  "id": 9,
  "type": "visa",
  "status": "submitted",
  "notes": "Documents submitted to the embassy.",
  "updated_by": { "id": 1, "name": "Amina Bello" },
  "created_at": "2026-11-24T12:00:00.000000Z"
}
```

## Auth

### POST /auth/login
Body: `{ "email": "...", "password": "...", "device_name": "Steadfast Tech Mobile" }`
200: `{ "token": "1|...", "user": User }`
401 invalid credentials. 403 inactive account.

### GET /auth/me
200: `{ "data": User }`

### POST /auth/logout
204.

### POST /auth/password
Body: `{ "current_password": "...", "password": "...", "password_confirmation": "..." }`
200: `{ "message": "Password updated." }`

## Dashboard

### GET /dashboard
```json
{
  "data": {
    "stats": {
      "clients_count": 42,
      "clients_this_month": 6,
      "bookings_count": 51,
      "active_bookings": 18,
      "deposits_collected": 38400000.00,
      "total_collected": 51200000.00,
      "outstanding_balances": 69800000.00,
      "refunds_total": 450000.00,
      "collected_this_month": 7400000.00,
      "payments_this_month": 9
    },
    "recent_clients": [Client],
    "recent_payments": [Payment],
    "package_breakdown": [
      { "package": PackageType, "bookings": 12, "travellers": 22, "total": 42000000.00, "collected": 21000000.00, "outstanding": 21000000.00 }
    ],
    "collection_series": [
      { "month": "2026-06", "label": "Jun", "collected": 4200000.00 }
    ],
    "settings": { "company_name": "Steadfast Tech Travel & Tours", "currency": "NGN", "deposit_percent": 30, "whatsapp_number": "+2348000000000" }
  }
}
```

## Package types

### GET /package-types
200: `{ "data": [PackageType] }` (only active, ordered by sort_order).
Optional `?country=` filter. Each includes live `slots_taken` / `slots_remaining`
and its nested `airline` and `hotel` objects (`null` when unset).

### GET /package-types/{id}
200: `{ "data": PackageType }`. Used by the mobile package editor. Managers can
preview an inactive package; agents/accountants receive 404 for one.

### POST /package-types (manager only)
```json
{
  "code": "UMR",
  "name": "Umrah",
  "country": "Saudi Arabia",
  "airline_id": 2,
  "hotel_id": 1,
  "trip_type": "round_trip",
  "tagline": "A sacred journey, handled with care",
  "description": "Return flights, visa, hotels near the Haram and guided ziyarah.",
  "base_price": 3500000,
  "low_season_multiplier": 0.90,
  "high_season_multiplier": 1.15,
  "peak_season_multiplier": 1.30,
  "slot_limit": 40,
  "duration_days": 10,
  "icon": "moon",
  "accent_color": "#0F6B5C",
  "is_active": true
}
```
201: `{ "data": PackageType }`. 422 when the 3-letter code is already used.
`airline_id` and `hotel_id` must reference existing partners and are nullable.
`trip_type` is nullable and one of `one_way`, `round_trip`.

### PATCH /package-types/{id} (manager only)
Same fields, all optional. 200: `{ "data": PackageType }`.

### DELETE /package-types/{id} (manager only)
200: `{ "message": "Package deleted." }`. 422 when the package already has
bookings; deactivate it instead with `PATCH { "is_active": false }`.

## Hotels

### GET /hotels
200: `{ "data": [Hotel] }` (active only, ordered by name).
```json
{
  "id": 1,
  "name": "Swissotel Al Maqam",
  "city": "Makkah",
  "country": "Saudi Arabia",
  "star_rating": 5,
  "fee_type": "per_night",
  "fee_label": "Per night",
  "fee_amount": 45000.00,
  "room_types": [
    { "type": "single", "label": "Single", "fee_amount": 45000.00 },
    { "type": "double", "label": "Double", "fee_amount": 56250.00 },
    { "type": "twin", "label": "Twin", "fee_amount": 56250.00 },
    { "type": "deluxe", "label": "Deluxe", "fee_amount": 72000.00 },
    { "type": "suite", "label": "Suite", "fee_amount": 99000.00 }
  ],
  "contact_phone": "+966 12 550 0000",
  "is_active": true
}
```
`fee_type` is `per_night`, `per_booking` or `percentage`. Each hotel
offers a set of `room_types` (`single`, `double`, `twin`, `deluxe`,
`suite`); a room's `fee_amount` is `null` when the hotel does not offer it.

### GET /hotels/{id}
200: `{ "data": Hotel }`.

### POST /hotels (manager only)
Body: `{ "name", "city", "country", "star_rating"?, "fee_type"?, "fee_amount", "room_types"?, "contact_phone"?, "is_active"? }`.
`room_types` takes entries like `{ "type": "suite", "fee_amount": 99000 }`.
201: `{ "data": Hotel }`.

### PATCH /hotels/{id} (manager only)
Same fields, all optional. 200: `{ "data": Hotel }`.

### DELETE /hotels/{id} (manager only)
200: `{ "data": { "deleted": true } }`.

## Airlines

### GET /airlines
200: `{ "data": [Airline] }` (active only, ordered by name).
```json
{
  "id": 2,
  "name": "Emirates",
  "iata_code": "EK",
  "country": "United Arab Emirates",
  "fee_type": "per_passenger",
  "fee_label": "Per passenger",
  "fee_amount": 85000.00,
  "classes": [
    { "class": "economy", "label": "Economy", "fee_amount": 85000.00 },
    { "class": "premium_economy", "label": "Premium Economy", "fee_amount": 115000.00 },
    { "class": "business", "label": "Business", "fee_amount": 210000.00 },
    { "class": "first", "label": "First", "fee_amount": 340000.00 }
  ],
  "is_active": true
}
```
`fee_type` is `per_passenger`, `per_booking` or `percentage`. Every cabin class
is always returned; `fee_amount: null` means that class is not offered.

### GET /airlines/{id}
200: `{ "data": Airline }`.

### POST /airlines (manager only)
Body: `{ "name", "iata_code", "country", "fee_type"?, "fee_amount"?, "classes"?, "is_active"? }`.
`fee_amount` is required unless `classes` is supplied. 201: `{ "data": Airline }`.

### PATCH /airlines/{id} (manager only)
Same fields, all optional. 200: `{ "data": Airline }`.

### DELETE /airlines/{id} (manager only)
200: `{ "data": { "deleted": true } }`.

## Clients

### GET /clients?search=&status=&package_id=&page=
Search matches client name, phone, email, id_number and booking tag number.
`status` filters clients with a booking in that status.
200: paginated `{ "data": [Client], "meta": {...}, "links": {...} }`

### POST /clients
Body:
```json
{
  "name": "Fatima Abubakar",
  "phone": "+234 806 111 2222",
  "email": "fatima@example.com",
  "nin": "NIN-88392011",
  "id_type": "NIN",
  "id_number": "NIN-88392011",
  "date_of_birth": "1991-04-12",
  "gender": "female",
  "address": "12 Ahmadu Bello Way, Kaduna",
  "next_of_kin_name": "Hauwa Abubakar",
  "next_of_kin_phone": "+234 806 333 4444",
  "next_of_kin_relationship": "Sister",
  "next_of_kin_address": "7 Sultan Road, Kaduna",
  "notes": null
}
```
201: `{ "data": Client }`. 422 with `errors.nin` when the NIN already exists and
`errors.id_number` when the ID/passport number already exists. The mobile app
checks both before submitting.

### GET /clients/check-id?id_number=...
Duplicate check used by the mobile registration form. Matches either `nin` or
`id_number`, including soft-deleted clients.
200:
```json
{
  "data": {
    "exists": true,
    "client": {
      "id": 12,
      "name": "Fatima Abubakar",
      "phone": "+234 806 111 2222",
      "nin": "NIN-88392011",
      "id_type": "NIN",
      "id_number": "NIN-88392011"
    }
  }
}
```
`client` is `null` when no match exists.

### GET /clients/{id}
200: `{ "data": Client }` with `bookings` (each Booking) and `documents`.

### PATCH /clients/{id}
Same fields as POST, all optional. 200: `{ "data": Client }`.

### DELETE /clients/{id}
Manager only. 204. Soft delete.

Every Client and Booking object includes `qr_payload` (HMAC-signed, so the
code cannot be forged):
- Client: `STEADFAST|CLIENT|{id}|{signature}`
- Booking: `STEADFAST|BOOKING|{id}|{signature}`

Print or show the booking code on the client card and let staff scan it.

### POST /qr/resolve
Body: `{ "payload": "STEADFAST|BOOKING|34|a1b2c3..." }`.
200: `{ "type": "client" | "booking", "data": Client | Booking }` for the signed
payload. 422 when the payload is not a valid code or the record no longer
exists. Manager/agent/accountant.
The cabin-class tag codes (`STEADFAST|{tag_number}|...`) are still resolved
through `GET /bookings?search={tag_number}`.

## Bookings

### GET /bookings?search=&status=&package_id=&client_id=&page=
Search matches client name, client phone, reference and tag number.
200: paginated `{ "data": [Booking], "meta": {...} }` (no nested payments/documents on list).

### POST /bookings
Body:
```json
{
  "client_id": 12,
  "package_type_id": 1,
  "airline_id": 2,
  "hotel_id": 1,
  "trip_type": "round_trip",
  "cabin_class": "business",
  "room_type": "suite",
  "travellers_count": 2,
  "season": "regular",
  "per_person_price": 3500000,
  "departure_date": "2027-02-14",
  "return_date": "2027-02-24",
  "notes": null
}
```
`per_person_price` optional; when omitted the package base price × season multiplier is used.
`season` optional, default `regular`.
`airline_id`, `hotel_id`, and `trip_type` are optional per-booking selections. When omitted
they inherit the package defaults; send `null` to clear one explicitly.
`cabin_class` (`economy`, `premium_economy`, `business`, `first`) and `room_type`
(`single`, `double`, `twin`, `deluxe`, `suite`) are optional; when set, the airline/hotel
fee for that class or room is added to the total following the partner's `fee_type`
(per passenger/night, per booking, or percentage of the package subtotal).
Total = per_person_price × travellers_count + cabin surcharge + room surcharge (server-calculated).
201: `{ "data": Booking }`. Status starts as `awaiting_deposit`, `tag_number` is null.
422 if the package has no slots left for the requested travellers.

### GET /bookings/{id}
200: `{ "data": Booking }` with payments (newest first), documents, reminders, travel_updates.

### PATCH /bookings/{id}
Update `travellers_count`, `season`, `per_person_price`, `airline_id`, `hotel_id`, `trip_type`, `cabin_class`, `room_type`, `departure_date`, `return_date`, `notes`. Recomputes totals (including class/room surcharges). Rejected after a deposit if the new total would make the paid amount invalid? It may only raise the total; lower total is allowed only when paid amount ≤ new total. Manager/agent.

### POST /bookings/{id}/payments
Body:
```json
{ "amount": 2100000, "method": "transfer", "reference": "GTB-90211", "paid_at": "2026-11-20", "notes": null }
```
- First payment must be ≥ 30% of total. If below, 422:
  `{ "message": "The minimum deposit is ₦2,100,000.00 (30%).", "errors": { "amount": ["..."] }, "minimum_deposit": 2100000 }`
- First valid payment gets type `deposit`, issues the tag and sets status `active`.
- Later payments get type `instalment`, can be any amount up to the balance.
- When balance reaches zero, status becomes `paid`.
- 422 for cancelled/refunded bookings, overpayment, amount < 1.
201: `{ "data": Payment, "booking": Booking, "tag": { "tag_number": "UMR-26-0001", "qr_payload": "STEADFAST|UMR-26-0001|Fatima Abubakar|..." } }`

### POST /bookings/{id}/refund
Manager or accountant. Body:
```json
{ "amount": 500000, "method": "transfer", "reference": "REF-001", "reason": "Visa declined" }
```
Creates a `refund` payment and lowers `amount_paid` / raises `refunded_amount`. 422 if amount exceeds amount paid.
201: `{ "data": Payment, "booking": Booking }`

### POST /bookings/{id}/cancel
Body: `{ "reason": "Client withdrew", "refund_amount": 0, "method": "transfer", "reference": null }`
Sets status `cancelled`, records reason/date. If `refund_amount > 0`, creates the refund payment in the same transaction.
200: `{ "data": Booking }`

### PATCH /bookings/{id}/travel
Body: `{ "visa_status": "submitted", "flight_status": "booked", "hotel_status": "confirmed", "note": "Embassy appointment booked." }`
All fields optional but at least one status is required. Creates TravelUpdate rows for changed statuses.
200: `{ "data": Booking }`

## NABRoll payments (online gateway)

See `docs/nabroll.md` for the upstream NABRoll v1.1 API specification. Config lives in
`config/nabroll.php` and uses `NABROLL_BASE_URL`, `NABROLL_PUBLIC_KEY`, `NABROLL_SECRET_KEY`,
`NABROLL_FEE_BEARER` env keys. Payment recording goes through the same rules as
`POST /bookings/{id}/payments` (minimum deposit, balance checks).

### POST /bookings/{id}/payments/nabroll
Manager, agent or accountant. Creates a NABRoll transaction for the booking and returns the
hosted checkout URL. Body (all optional):
```json
{ "amount": 500000, "response_url": "https://example.com/nabroll-return", "description": "Umrah deposit" }
```
- `amount` defaults to the outstanding balance; rejected above the balance.
201:
```json
{
  "data": {
    "id": 3, "booking_id": 12, "payer_ref": "BK12-9F3A21BC", "amount": 500000.00,
    "transaction_ref": "862698572355", "payment_code": "adet2312938dx",
    "payment_url": "https://demo.nabroll.com.ng/web/checkout/adet2312938dx",
    "status": "initiated", "payment_id": null, "paid_at": null
  }
}
```
Send the customer to `payment_url` (web checkout). 502 with `{ "message": "..." }` if the
gateway call fails; the stored transaction is marked `failed`.

### POST /payments/nabroll/verify
Manager, agent or accountant. Body: `{ "transaction_ref": "862698572355" }`.
Calls the NABRoll verify endpoint (mandatory per spec before updating records) and, when the
transaction is `SUCCESSFUL`, records the payment once (idempotent) mapping the gateway channel
to a payment method (`Card` → `card`, else `transfer`/`ussd`/`pos`).
200: `{ "data": { "transaction": NabrollTransaction, "payment": Payment | null } }`
404 for unknown references.

### POST /webhooks/nabroll (no auth)
Real-time notification endpoint for the webhook profiled in the NABRoll dashboard. Handles
`transaction.successful` events: verifies via the NABRoll API, records the payment exactly
once, and returns 200. Unknown references and other event types are acknowledged with 200 so
NABRoll stops retrying. Staff can always fall back to `POST /payments/nabroll/verify`.

## Payments & receipts

### GET /payments?booking_id=&type=&method=&from=&to=&page=
200: paginated Payment list with client + booking summaries.

### GET /payments/{id}/receipt
200:
```json
{
  "data": {
    "receipt_number": "RCP-26-000041",
    "issued_at": "2026-11-20T10:10:00.000000Z",
    "company": { "name": "Steadfast Tech Travel & Tours", "address": "...", "phone": "...", "email": "...", "whatsapp_number": "..." },
    "client": { "id": 12, "name": "Fatima Abubakar", "phone": "..." },
    "booking": { "reference": "VD-26-0031", "tag_number": "UMR-26-0001", "package": "Umrah", "travellers_count": 2, "total_amount": 7000000.00 },
    "payment": Payment,
    "staff": { "id": 2, "name": "Tunde Okafor" },
    "summary": { "total_amount": 7000000.00, "amount_paid": 3100000.00, "balance": 3900000.00, "deposit_percent": 30 },
    "qr_payload": "STEADFAST|RCP-26-000041|UMR-26-0001|7000000.00",
    "share_text": "Steadfast Tech receipt RCP-26-000041 ...",
    "whatsapp_url": "https://wa.me/2348061112222?text=..."
  }
}
```

## Documents

### POST /clients/{id}/documents (multipart/form-data)
Fields: `file` (jpg/jpeg/png/pdf, max 5 MB), `type` (`passport`, `photo`, `other`), optional `booking_id`.
201: `{ "data": Document }`

### DELETE /documents/{id}
204.

### GET /documents/{id}/download
Signed URL only (`signed` middleware), no bearer token required. Streams the file.

## Reminders

### GET /reminders?status=&channel=&page=
200: paginated Reminder list.

### POST /bookings/{id}/reminders
Body: `{ "channel": "whatsapp", "message": null }`
When message is null the server builds:
`Dear {name}, your Steadfast Tech balance of ₦{balance} for {package} ({tag}) is due. Kindly contact us to complete payment. Thank you.`
201: `{ "data": Reminder }` with `share_url`.

### PATCH /reminders/{id}
Body: `{ "status": "sent" }` (or `failed`). Sets `sent_at` when sent.
200: `{ "data": Reminder }`

## Reports

### GET /reports?from=2026-01-01&to=2026-12-31
200:
```json
{
  "data": {
    "range": { "from": "2026-01-01", "to": "2026-12-31" },
    "summary": {
      "clients": 42, "bookings": 51, "travellers": 97,
      "contracted": 210000000.00, "collected": 51200000.00,
      "deposits": 38400000.00, "instalments": 12800000.00,
      "refunds": 450000.00, "outstanding": 69800000.00
    },
    "by_package": [
      { "package": { "id": 1, "code": "UMR", "name": "Umrah", "accent_color": "#0F6B5C" }, "bookings": 12, "travellers": 22, "contracted": 77000000.00, "collected": 31000000.00, "outstanding": 46000000.00 }
    ],
    "by_staff": [
      { "staff": { "id": 2, "name": "Tunde Okafor", "role": "agent" }, "clients": 18, "bookings": 21, "payments": 34, "collected": 24000000.00 }
    ],
    "monthly": [
      { "month": "2026-06", "label": "Jun", "collected": 4200000.00, "refunds": 0.00 }
    ]
  }
}
```
`from`/`to` optional; default current year.

## Audit log

### GET /audit-logs?action=&user_id=&from=&to=&page=
Manager + accountant only. 200 paginated:
```json
{
  "id": 88,
  "action": "payment.recorded",
  "description": "Deposit of ₦2,100,000.00 recorded for UMR-26-0001",
  "auditable_type": "App\\Models\\Payment",
  "auditable_id": 41,
  "meta": { "amount": 2100000, "tag": "UMR-26-0001" },
  "user": { "id": 2, "name": "Tunde Okafor", "role": "agent" },
  "ip_address": "127.0.0.1",
  "created_at": "2026-11-20T10:10:00.000000Z"
}
```

## Staff (manager only)

### GET /staff
200: `{ "data": [User] }`

### POST /staff
Body: `{ "name": "...", "email": "...", "phone": "...", "role": "agent", "password": "..." }`
201: `{ "data": User }`. 422 duplicate email.

### PATCH /staff/{id}
Body: `{ "name"?, "phone"?, "role"?, "is_active"? }`
200: `{ "data": User }`. Cannot deactivate the last active manager.

## Settings

### GET /settings
200: `{ "data": { "company_name": "...", "company_address": "...", "company_phone": "...", "company_email": "...", "whatsapp_number": "...", "deposit_percent": 30, "currency": "NGN" } }`

### PATCH /settings (manager only)
Body: any of the above. 200: `{ "data": {...} }`

## Roles

- `manager`: everything.
- `agent`: clients, bookings, payments, documents, reminders, travel updates, receipts, dashboard, reports (read).
- `accountant`: read clients/bookings, record payments and refunds, reminders, reports, audit logs, receipts. Cannot create clients/bookings or manage staff.
- Staff management, settings update, client delete: manager only.
- Refunds and cancellations: manager + accountant (cancellation also agent? No — agent may cancel with reason but no refund? Keep cancellation manager/accountant only).
- Audit logs: manager + accountant.

## Mobile app coverage

Every request made by `mobile/src/lib/api.ts` is backed by a route in this document.

| Mobile screen | Endpoints |
|---|---|
| Login / session | `POST /auth/login`, `GET /auth/me`, `POST /auth/logout`, `POST /auth/password` |
| Dashboard | `GET /dashboard` |
| Packages | `GET /package-types`, `GET /package-types/{id}`, `POST /package-types`, `PATCH /package-types/{id}`, `DELETE /package-types/{id}` |
| Partners | `GET /hotels`, `GET /hotels/{id}`, `POST /hotels`, `PATCH /hotels/{id}`, `DELETE /hotels/{id}` and the same set for `/airlines` |
| Clients | `GET /clients`, `GET /clients/check-id`, `POST /clients`, `GET /clients/{id}`, `PATCH /clients/{id}`, `DELETE /clients/{id}` |
| Bookings | `GET /bookings`, `POST /bookings`, `GET /bookings/{id}`, `PATCH /bookings/{id}`, `POST /bookings/{id}/payments`, `POST /bookings/{id}/refund`, `POST /bookings/{id}/cancel`, `PATCH /bookings/{id}/travel`, `POST /bookings/{id}/reminders` |
| Online payment | `POST /bookings/{id}/payments/nabroll`, `POST /payments/nabroll/verify` |
| Documents | `POST /clients/{id}/documents`, `DELETE /documents/{id}`, `GET /documents/{id}/download` |
| Payments & receipts | `GET /payments`, `GET /payments/{id}/receipt` |
| Reminders | `GET /reminders`, `PATCH /reminders/{id}` |
| Reports | `GET /reports` |
| Audit log | `GET /audit-logs` |
| Staff | `GET /staff`, `POST /staff`, `PATCH /staff/{id}`, `DELETE /staff/{id}` |
| Settings | `GET /settings`, `PATCH /settings` |

The mobile contract is covered by
`tests/Feature/Api/MobileApiContractTest.php` (login, catalog, clients, bookings,
deposit, receipt, travel update, reminders, dashboard, reports, audit log, staff
and settings).

## Seed accounts

| Role | Email | Password |
|---|---|---|
| Manager | `manager@steadfasttech.test` | `password` |
| Agent | `agent@steadfasttech.test` | `password` |
| Accountant | `accountant@steadfasttech.test` | `password` |

## Demo data expectations

- Six package types (UMR, HAJ, SAF, HON, HOL, COR) with naira prices.
- 8+ clients, 9+ bookings across all statuses, valid tags for deposited bookings, one awaiting deposit with no tag.
- Payment history spanning the last 6 months so charts and reports look alive.
- One fully paid booking, one cancelled booking with a partial refund, one reminder, travel updates, audit entries.
- Deposit percent 30, company name "Steadfast Tech Travel & Tours".
