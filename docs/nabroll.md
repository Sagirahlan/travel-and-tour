# NABRoll Payment Gateway — Technical API Specification

**Version 1.1** · A product of Steadfast Tech · Last edited March 2024

Integration guide for collecting and processing transactions through the NABRoll payment interface.

## Table of contents

- [Introduction](#introduction)
- [Initiate transaction](#initiate-transaction)
- [Re-generate transaction reference](#re-generate-transaction-reference)
- [Verify transaction](#verify-transaction)
- [Web checkout](#web-checkout)
- [Call-back operation](#call-back-operation)
- [Transaction split (programmatically)](#transaction-split-programmatically)
- [CBN bank codes](#cbn-bank-codes)

## Introduction

This document is a technical and integration document for the NABRoll payment gateway. It
provides guidance for integrating the payment interface for collection and processing of
transactions using various payment channels.

Base URL (demo): `https://demo.nabroll.com.ng`

## Initiate transaction

Generates the NABRoll Transaction Reference (NTR) and payment code used to complete or
authorize a payment. Every reference generated is unique. Save the transaction information
in your database **before** initiating, as the same information is required for verification.

| | |
|---|---|
| URL | `POST https://demo.nabroll.com.ng/api/v1/transactions/initiate` |
| Content-Type | `application/json` |

**Hash generation**

```php
$hashString = $payerRefNo . $amount . $publicApiKey;
$hash = hash_hmac('sha256', $hashString, $secretApiKey);
```

**Request payload**

```json
{
    "ApiKey": "PK_TEST_EWRdfksadfierw",
    "Hash": "dWedkseiwekldsfjndsfafd2932ks8e2",
    "Amount": "200.00",
    "PayerRefNo": "0000001",
    "PayerName": "Sani Bello",
    "Email": "sani@example.com",
    "Mobile": "08123456789",
    "Description": "Application Fees",
    "ResponseUrl": "https://example.com/nabrollResponsePage/",
    "MetaData": "Applicant ID: 233",
    "FeeBearer": "Customer"
}
```

**Response payload**

```json
{
    "status": "SUCCESSFUL",
    "code": "00",
    "msg": "Payment Successful",
    "TransactionRef": "862698572355",
    "PaymentCode": "adet2312938dx",
    "PaymentUrl": "https://demo.nabroll.com.ng/web/checkout/adet2312938dx",
    "ShortPaymentUrl": null
}
```

| Field | Remark |
|---|---|
| ResponseUrl | Optional, but needed when the customer should seamlessly continue with service upon payment confirmation. See [Web checkout](#web-checkout). |
| MetaData | Optional |
| FeeBearer | Optional. Defaults to `Customer`. Options: `Customer` or `Merchant` |

## Re-generate transaction reference

Regenerates the NTR/payment code for an existing transaction.

| | |
|---|---|
| URL | `POST https://demo.nabroll.com.ng/api/v1/transactions/inittransactionref` |
| Content-Type | `application/json` |

Hash generation and request/response payloads are identical to
[Initiate transaction](#initiate-transaction).

## Verify transaction

Retrieves the details of a particular transaction.

| | |
|---|---|
| URL | `POST https://demo.nabroll.com.ng/api/v1/transactions/verify` |
| Content-Type | `application/json` |

**Hash generation**

```php
$hashString = $payerRefNo . $amount . $transactionRef . $publicApiKey;
$hash = hash_hmac('sha256', $hashString, $secretApiKey);
```

**Request payload**

```json
{
    "ApiKey": "PK_TEST_12345",
    "Hash": "d234dkiewierjerjskoeiwo48344d23Qkddf",
    "TransactionRef": "862698572355"
}
```

**Response payload**

```json
{
    "status": "SUCCESSFUL",
    "code": "00",
    "msg": "Payment Successful",
    "metadata": null,
    "TransactionRef": "862698572355",
    "amount": "250.00",
    "PayerRefNo": "SCI892001",
    "paymentRef": "NBRLLTESTSS0X5",
    "channel": "Card",
    "bank": "Mastercard",
    "accountNumber": "5123-45xx-xxxx-0008",
    "pan": "5123-45xx-xxxx-0008",
    "paymentDate": "2023-09-04 00:54:53"
}
```

## Web checkout

| | |
|---|---|
| URL | `GET https://demo.nabroll.com.ng/web/checkout/[PAYMENT_CODE]` |
| Verb | GET |

**Token hash**

```php
$hashString = $payerRefNo . $paymentCode . $amount;
$token = md5($hashString);
```

**Response payload** (sent to the `ResponseUrl` provided during initiation)

```
[RESPONSE_URL_PROVIDED_DURING_TRANSACTION_INITIATION]
    ?token=dweirekjerjdfdFkIjekrj
    &TransactionRef=862698572355
    &Msg=Payment+Successful
```

| Field | Remark |
|---|---|
| `[RESPONSE_URL_PROVIDED_DURING_TRANSACTION_INITIATION]` | The `ResponseUrl` used during initiate transaction |
| `[PAYMENT_CODE]` | The `PaymentCode` received during initiate transaction |
| `token` | URL-decode before use |
| `TransactionRef` | URL-decode before use |
| `Msg` | URL-decode before use |

> **You are required to call the verify API endpoint before updating your records for
> successful transactions.**

## Call-back operation

NABRoll sends payment status notifications in real time as soon as a payment is authorized,
to the notification webhook profiled in the NABRoll dashboard.

NABRoll retries the notification **4 times within an hour** until it receives an HTTP 200
response. There is also a transaction query (verify endpoint) to get status if the
real-time notification is missed.

**Sample notification for a successful transaction**

```json
{
    "id": "61867fd2fc6287067238510ac6b443cfbd8d51c0",
    "type": "transaction.successful",
    "TransactionRef": "862698572355",
    "date": "2023-09-04 00:54:53",
    "data": {
        "status": "SUCCESSFUL",
        "code": "00",
        "msg": "Payment Successful",
        "metadata": null,
        "TransactionRef": "862698572355",
        "amount": "250.00",
        "PayerRefNo": "SCI892001",
        "paymentRef": "NBRLLTESTSS0X5",
        "channel": "Card",
        "bank": "Mastercard",
        "accountNumber": "5123-45xx-xxxx-0008",
        "pan": "5123-45xx-xxxx-0008",
        "paymentDate": "2023-09-04 00:54:53"
    }
}
```

> **Note:** You are required to call the verify API endpoint before updating your records
> for successful transactions.

## Transaction split (programmatically)

Splits the transaction settlement amount across beneficiaries. The split is defined during
transaction initiation in the `MetaData` field and may contain as many instructions as
needed — but any split that leaves a zero or negative settlement amount to the merchant
(after all deductions) is ignored.

Split types:

- **Bank account** — pay a beneficiary via bank details
- **NABRoll wallet** — pay a beneficiary via NABRoll Wallet ID

> **Note:** Splits are only honoured when **Enable Split** is set to **Yes** in the
> Settlement Split Configuration of the NABRoll dashboard.

| | |
|---|---|
| URL | `POST https://demo.nabroll.com.ng/api/v1/transactions/initiate` |
| Content-Type | `application/json` |

**Request payload**

```json
{
    "ApiKey": "PK_TEST_EWRdfksadfierw",
    "Hash": "dWedkseiwekldsfjndsfafd2932ks8e2",
    "Amount": "200.00",
    "PayerRefNo": "0000001",
    "PayerName": "Sani Bello",
    "Email": "sani@example.com",
    "Mobile": "08123456789",
    "Description": "Application Fees",
    "ResponseUrl": "https://example.com/nabrollResponsePage/",
    "MetaData": "{\"transaction_split\": [{\"split_type\": \"bank_account\", \"deduction_type\": \"Fixed\", \"rate\": \"250.40\", \"bank_code\": \"058\", \"account_no\": \"0011223344\", \"account_name\": \"Developer One\"}, {\"split_type\": \"bank_account\", \"deduction_type\": \"Percentage\", \"rate\": \"3\", \"bank_code\": \"057\", \"account_no\": \"0011223355\", \"account_name\": \"Developer Two\"}, {\"split_type\": \"wallet\", \"deduction_type\": \"Fixed\", \"rate\": \"150.00\", \"wallet_id\": \"hdxdi923bvhd239d\"}, {\"split_type\": \"wallet\", \"deduction_type\": \"Percentage\", \"rate\": \"5.50\", \"wallet_id\": \"d2482xHs2Qddf8inm\"}]}",
    "FeeBearer": "Customer"
}
```

**Response payload**

Identical to [Initiate transaction](#initiate-transaction).

**Split field reference**

| Field | Remark |
|---|---|
| `transaction_split` | Mandatory for split. Array of split beneficiaries in JSON. |
| `split_type` | Mandatory. Options: `bank_account` or `wallet` |
| `deduction_type` | Mandatory. Options: `Fixed` or `Percentage` |
| `rate` | Mandatory. Exact amount for `Fixed`, or percentage rate (without the `%` symbol) for `Percentage` |
| `bank_code` | Mandatory for `bank_account`. Use CBN-approved bank codes (see below) |
| `account_no` | Mandatory for `bank_account`. 10-digit NUBAN account number |
| `account_name` | Optional, but important |
| `wallet_id` | Mandatory for `wallet`. Retrieved from the beneficiary's NABRoll dashboard |

## CBN bank codes

| Bank code | Bank |
|---|---|
| 044 | Access Bank |
| 023 | Citi Bank |
| 559 | Coronation Merchant Bank |
| 551 | Covenant |
| 050 | Ecobank |
| 084 | Enterprise Bank |
| 040 | Equitorial Trust Bank |
| 070 | Fidelity Bank |
| 011 | First Bank |
| 214 | First City Monument Bank |
| 085 | First Inland Bank |
| 103 | Globus Bank |
| 058 | Guaranty Trust Bank |
| 030 | Heritage Bank |
| 800 | Hope PSB |
| 301 | Jaiz Bank |
| 082 | Keystone Bank |
| 014 | Mainstreet Bank |
| 50515 | MoniePoint |
| 561 | New Prudential Bank |
| 100004 | OPAY |
| 076 | Polaris Bank |
| 101 | Providus Bank |
| 221 | Stanbic IBTC Bank |
| 068 | Standard Chartered Bank |
| 232 | Sterling Bank |
| 100 | SunTrust |
| 302 | TAJ Bank |
| 032 | Union Bank |
| 033 | United Bank for Africa |
| 215 | Unity Bank |
| 035 | Wema Bank |
| 057 | Zenith Bank |
