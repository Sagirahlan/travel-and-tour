<?php

return [
    'base_url' => env('NABROLL_BASE_URL', 'https://demo.nabroll.com.ng'),
    'public_key' => env('NABROLL_PUBLIC_KEY'),
    'secret_key' => env('NABROLL_SECRET_KEY'),
    'fee_bearer' => env('NABROLL_FEE_BEARER', 'Customer'),
];
