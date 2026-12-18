<?php

use App\Http\Controllers\Api\AirlineController;
use App\Http\Controllers\Api\AuditLogController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BookingController;
use App\Http\Controllers\Api\ClientController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\DocumentController;
use App\Http\Controllers\Api\HotelController;
use App\Http\Controllers\Api\NabrollController;
use App\Http\Controllers\Api\PackageTypeController;
use App\Http\Controllers\Api\PaymentController;
use App\Http\Controllers\Api\QrController;
use App\Http\Controllers\Api\ReminderController;
use App\Http\Controllers\Api\ReportController;
use App\Http\Controllers\Api\SettingController;
use App\Http\Controllers\Api\StaffController;
use Illuminate\Support\Facades\Route;

Route::post('auth/login', [AuthController::class, 'login']);

Route::get('documents/{document}/download', [DocumentController::class, 'download'])
    ->middleware('signed')
    ->name('documents.download');

// NABRoll payment notifications (unauthenticated, throttled).
Route::post('webhooks/nabroll', [NabrollController::class, 'webhook'])
    ->middleware('throttle:60,1')
    ->name('nabroll.webhook');

Route::middleware(['auth:sanctum', 'active'])->group(function () {
    Route::get('auth/me', [AuthController::class, 'me']);
    Route::post('auth/logout', [AuthController::class, 'logout']);
    Route::post('auth/password', [AuthController::class, 'password']);

    Route::get('dashboard', DashboardController::class);
    Route::get('package-types', [PackageTypeController::class, 'index']);
    Route::get('package-types/{packageType}', [PackageTypeController::class, 'show']);
    Route::post('package-types', [PackageTypeController::class, 'store'])->middleware('role:manager');
    Route::patch('package-types/{packageType}', [PackageTypeController::class, 'update'])->middleware('role:manager');
    Route::delete('package-types/{packageType}', [PackageTypeController::class, 'destroy'])->middleware('role:manager');

    Route::get('hotels', [HotelController::class, 'index']);
    Route::get('hotels/{hotel}', [HotelController::class, 'show']);
    Route::post('hotels', [HotelController::class, 'store'])->middleware('role:manager');
    Route::patch('hotels/{hotel}', [HotelController::class, 'update'])->middleware('role:manager');
    Route::delete('hotels/{hotel}', [HotelController::class, 'destroy'])->middleware('role:manager');

    Route::get('airlines', [AirlineController::class, 'index']);
    Route::get('airlines/{airline}', [AirlineController::class, 'show']);
    Route::post('airlines', [AirlineController::class, 'store'])->middleware('role:manager');
    Route::patch('airlines/{airline}', [AirlineController::class, 'update'])->middleware('role:manager');
    Route::delete('airlines/{airline}', [AirlineController::class, 'destroy'])->middleware('role:manager');

    Route::get('clients', [ClientController::class, 'index'])->middleware('role:manager,agent,accountant');
    Route::post('clients', [ClientController::class, 'store'])->middleware('role:manager,agent');
    Route::post('qr/resolve', [QrController::class, 'resolve'])->middleware('role:manager,agent,accountant');
    Route::get('clients/check-id', [ClientController::class, 'checkId'])->middleware('role:manager,agent');
    Route::get('clients/{client}', [ClientController::class, 'show'])->middleware('role:manager,agent,accountant');
    Route::patch('clients/{client}', [ClientController::class, 'update'])->middleware('role:manager,agent');
    Route::delete('clients/{client}', [ClientController::class, 'destroy'])->middleware('role:manager');
    Route::post('clients/{client}/documents', [DocumentController::class, 'store'])->middleware('role:manager,agent');

    Route::get('bookings', [BookingController::class, 'index'])->middleware('role:manager,agent,accountant');
    Route::post('bookings', [BookingController::class, 'store'])->middleware('role:manager,agent');
    Route::get('bookings/{booking}', [BookingController::class, 'show'])->middleware('role:manager,agent,accountant');
    Route::patch('bookings/{booking}', [BookingController::class, 'update'])->middleware('role:manager,agent');
    Route::post('bookings/{booking}/payments', [BookingController::class, 'payment'])->middleware('role:manager,agent,accountant');
    Route::post('bookings/{booking}/payments/nabroll', [NabrollController::class, 'initiate'])->middleware('role:manager,agent,accountant');
    Route::post('payments/nabroll/verify', [NabrollController::class, 'verify'])->middleware('role:manager,agent,accountant');
    Route::post('bookings/{booking}/refund', [BookingController::class, 'refund'])->middleware('role:manager,accountant');
    Route::post('bookings/{booking}/cancel', [BookingController::class, 'cancel'])->middleware('role:manager,accountant');
    Route::patch('bookings/{booking}/travel', [BookingController::class, 'travel'])->middleware('role:manager,agent');
    Route::post('bookings/{booking}/reminders', [ReminderController::class, 'store'])->middleware('role:manager,agent,accountant');

    Route::get('payments', [PaymentController::class, 'index'])->middleware('role:manager,agent,accountant');
    Route::get('payments/{payment}/receipt', [PaymentController::class, 'receipt'])->middleware('role:manager,agent,accountant');

    Route::get('reminders', [ReminderController::class, 'index'])->middleware('role:manager,agent,accountant');
    Route::patch('reminders/{reminder}', [ReminderController::class, 'update'])->middleware('role:manager,agent,accountant');

    Route::get('reports', ReportController::class)->middleware('role:manager,agent,accountant');

    Route::get('audit-logs', [AuditLogController::class, 'index'])->middleware('role:manager,accountant');

    Route::get('staff', [StaffController::class, 'index'])->middleware('role:manager');
    Route::post('staff', [StaffController::class, 'store'])->middleware('role:manager');
    Route::patch('staff/{staff}', [StaffController::class, 'update'])->middleware('role:manager');
    Route::delete('staff/{staff}', [StaffController::class, 'destroy'])->middleware('role:manager');

    Route::get('settings', [SettingController::class, 'index']);
    Route::patch('settings', [SettingController::class, 'update'])->middleware('role:manager');

    Route::delete('documents/{document}', [DocumentController::class, 'destroy'])->middleware('role:manager,agent');
});
