<?php

use App\Http\Controllers\NotificationController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::inertia('/', 'Welcome')->name('home');

Route::middleware(['auth'])->group(function () {
    Route::inertia('dashboard', 'Dashboard')->name('dashboard');

    Route::inertia('scan', 'Scan')->name('scan.index');

    Route::inertia('clients', 'clients/Index')->name('clients.index');
    Route::get('clients/{client}', fn (int $client) => Inertia::render('clients/Show', [
        'clientId' => $client,
    ]))->whereNumber('client')->name('clients.show');

    Route::inertia('bookings', 'bookings/Index')->name('bookings.index');
    Route::inertia('bookings/new', 'bookings/New')->name('bookings.new');
    Route::get('bookings/{booking}', fn (int $booking) => Inertia::render('bookings/Show', [
        'bookingId' => $booking,
    ]))->whereNumber('booking')->name('bookings.show');
    Route::get('bookings/{booking}/payment', fn (int $booking) => Inertia::render('bookings/Payment', [
        'bookingId' => $booking,
    ]))->whereNumber('booking')->name('bookings.payment');
    Route::get('bookings/{booking}/receipt/{payment}', fn (int $booking, int $payment) => Inertia::render('bookings/Receipt', [
        'bookingId' => $booking,
        'paymentId' => $payment,
    ]))->whereNumber(['booking', 'payment'])->name('bookings.receipt');

    Route::inertia('packages', 'Packages')->name('packages.index');
    Route::inertia('partners', 'Partners')->name('partners.index');
    Route::inertia('reminders', 'Reminders')->name('reminders.index');
    Route::inertia('reports', 'Reports')->name('reports.index');
    Route::inertia('staff', 'Staff')->name('staff.index');
    Route::inertia('audit', 'Audit')->name('audit.index');

    Route::post('notifications/read-all', [NotificationController::class, 'readAll'])->name('notifications.read-all');
    Route::post('notifications/{id}/read', [NotificationController::class, 'read'])->name('notifications.read');
});

require __DIR__.'/settings.php';
