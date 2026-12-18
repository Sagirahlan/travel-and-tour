<script setup lang="ts">
import { Head, Link } from '@inertiajs/vue3';
import {
    ArrowUpRight,
    BadgeCheck,
    Bell,
    CalendarDays,
    CreditCard,
    Edit3,
    FileCheck2,
    FileText,
    Hotel,
    MessageCircle,
    Plane,
    RotateCcw,
    ShieldAlert,
    Users,
    Wallet,
    XCircle,
} from '@lucide/vue';
import { computed, onMounted, ref } from 'vue';
import { toast } from 'vue-sonner';
import BookingProgress from '@/components/steadfasttech/BookingProgress.vue';
import StatusBadge from '@/components/steadfasttech/StatusBadge.vue';
import TagCard from '@/components/steadfasttech/TagCard.vue';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useRole } from '@/composables/useRole';
import { ApiError, api } from '@/lib/api';
import {
    documentTypeLabel,
    fileSize,
    formatDate,
    formatDateTime,
    formatNaira,
    methodLabel,
    paymentTypeLabel,
    staffCode,
    tagQrPayload,
    titleCase,
} from '@/lib/format';
import type {
    Booking,
    PaymentMethod,
    Season,
    TravelStatus,
} from '@/types/steadfasttech';

const props = defineProps<{
    bookingId: number;
}>();

defineOptions({
    layout: {
        breadcrumbs: [
            { title: 'Dashboard', href: '/dashboard' },
            { title: 'Bookings', href: '/bookings' },
            { title: 'Booking Detail', href: '#' },
        ],
    },
});

const { canEdit, canRefund } = useRole();

const loading = ref(true);
const error = ref<string | null>(null);
const booking = ref<Booking | null>(null);

const travelOpen = ref(false);
const visa = ref<TravelStatus>('pending');
const flight = ref<TravelStatus>('pending');
const hotel = ref<TravelStatus>('pending');
const travelNote = ref('');
const savingTravel = ref(false);
const travelError = ref<string | null>(null);

const editOpen = ref(false);
const travellers = ref(1);
const season = ref<Season>('regular');
const departureDate = ref('');
const returnDate = ref('');
const bookingNotes = ref('');
const savingEdit = ref(false);
const editError = ref<string | null>(null);

const reminderOpen = ref(false);
const reminderChannel = ref<'whatsapp' | 'sms'>('whatsapp');
const reminderMessage = ref('');
const sendingReminder = ref(false);

const refundOpen = ref(false);
const refundAmount = ref('');
const refundMethod = ref<PaymentMethod>('transfer');
const refundRef = ref('');
const refundReason = ref('');
const savingRefund = ref(false);
const refundError = ref<string | null>(null);

const cancelOpen = ref(false);
const cancelReason = ref('');
const cancelRefund = ref('0');
const cancelMethod = ref<PaymentMethod>('transfer');
const cancelRef = ref('');
const savingCancel = ref(false);
const cancelError = ref<string | null>(null);

const visaOptions: TravelStatus[] = ['pending', 'submitted', 'approved', 'rejected'];
const flightOptions: TravelStatus[] = ['pending', 'booked', 'ticketed', 'flown'];
const hotelOptions: TravelStatus[] = ['pending', 'reserved', 'confirmed'];
const seasonOptions: Season[] = ['low', 'regular', 'high', 'peak'];
const methods: PaymentMethod[] = ['transfer', 'cash', 'pos', 'card', 'ussd'];

const isClosed = computed(() =>
    booking.value ? ['cancelled', 'refunded'].includes(booking.value.status) : false,
);
const canPay = computed(
    () => !isClosed.value && (booking.value?.balance ?? 0) > 0,
);

async function loadBooking() {
    loading.value = true;
    error.value = null;
    try {
        booking.value = await api.bookings.get(props.bookingId);
    } catch (err) {
        error.value =
            err instanceof Error ? err.message : 'Booking not found.';
    } finally {
        loading.value = false;
    }
}

onMounted(() => {
    void loadBooking();
});

function openTravel() {
    if (!booking.value) {
        return;
    }
    visa.value = booking.value.visa_status;
    flight.value = booking.value.flight_status;
    hotel.value = booking.value.hotel_status;
    travelNote.value = '';
    travelError.value = null;
    travelOpen.value = true;
}

async function submitTravel() {
    if (!booking.value) {
        return;
    }
    savingTravel.value = true;
    travelError.value = null;
    try {
        const payload: {
            visa_status?: string;
            flight_status?: string;
            hotel_status?: string;
            note?: string | null;
        } = { note: travelNote.value.trim() || null };
        if (visa.value !== booking.value.visa_status) {
            payload.visa_status = visa.value;
        }
        if (flight.value !== booking.value.flight_status) {
            payload.flight_status = flight.value;
        }
        if (hotel.value !== booking.value.hotel_status) {
            payload.hotel_status = hotel.value;
        }
        booking.value = await api.bookings.updateTravel(
            booking.value.id,
            payload,
        );
        travelOpen.value = false;
        toast.success('Travel readiness updated.');
    } catch (err) {
        const apiErr = err as ApiError;
        travelError.value =
            apiErr.firstError?.() ?? apiErr.message ?? 'Update failed.';
    } finally {
        savingTravel.value = false;
    }
}

function openEdit() {
    if (!booking.value) {
        return;
    }
    travellers.value = booking.value.travellers_count;
    season.value = booking.value.season;
    departureDate.value = booking.value.departure_date ?? '';
    returnDate.value = booking.value.return_date ?? '';
    bookingNotes.value = booking.value.notes ?? '';
    editError.value = null;
    editOpen.value = true;
}

async function submitEdit() {
    if (!booking.value) {
        return;
    }
    savingEdit.value = true;
    editError.value = null;
    try {
        booking.value = await api.bookings.update(booking.value.id, {
            travellers_count: Math.max(1, Number(travellers.value) || 1),
            season: season.value,
            departure_date: departureDate.value.trim() || null,
            return_date: returnDate.value.trim() || null,
            notes: bookingNotes.value.trim() || null,
        });
        editOpen.value = false;
        toast.success('Booking updated.');
    } catch (err) {
        const apiErr = err as ApiError;
        editError.value =
            apiErr.firstError?.() ?? apiErr.message ?? 'Update failed.';
    } finally {
        savingEdit.value = false;
    }
}

async function submitReminder() {
    if (!booking.value) {
        return;
    }
    sendingReminder.value = true;
    try {
        const reminder = await api.bookings.createReminder(booking.value.id, {
            channel: reminderChannel.value,
            message: reminderMessage.value.trim() || null,
        });
        reminderOpen.value = false;
        reminderMessage.value = '';
        toast.success(`${reminderChannel.value.toUpperCase()} reminder queued.`);
        if (reminder.share_url) {
            window.open(reminder.share_url, '_blank');
        }
        await loadBooking();
    } catch (err) {
        toast.error(
            err instanceof Error ? err.message : 'Could not queue reminder.',
        );
    } finally {
        sendingReminder.value = false;
    }
}

async function submitRefund() {
    if (!booking.value) {
        return;
    }
    savingRefund.value = true;
    refundError.value = null;
    try {
        await api.bookings.refund(booking.value.id, {
            amount: Number(refundAmount.value.replace(/[^\d.]/g, '')) || 0,
            method: refundMethod.value,
            reference: refundRef.value.trim() || null,
            reason: refundReason.value.trim(),
        });
        refundOpen.value = false;
        toast.success('Refund recorded on the ledger.');
        await loadBooking();
    } catch (err) {
        const apiErr = err as ApiError;
        refundError.value =
            apiErr.firstError?.() ?? apiErr.message ?? 'Refund failed.';
    } finally {
        savingRefund.value = false;
    }
}

async function submitCancel() {
    if (!booking.value) {
        return;
    }
    savingCancel.value = true;
    cancelError.value = null;
    try {
        await api.bookings.cancel(booking.value.id, {
            reason: cancelReason.value.trim(),
            refund_amount:
                Number(cancelRefund.value.replace(/[^\d.]/g, '')) || 0,
            method: cancelMethod.value,
            reference: cancelRef.value.trim() || null,
        });
        cancelOpen.value = false;
        toast.info('Booking cancelled.');
        await loadBooking();
    } catch (err) {
        const apiErr = err as ApiError;
        cancelError.value =
            apiErr.firstError?.() ?? apiErr.message ?? 'Cancellation failed.';
    } finally {
        savingCancel.value = false;
    }
}
</script>

<template>
    <Head
        :title="
            booking
                ? `${booking.reference} · ${booking.package.name}`
                : 'Booking Detail'
        "
    />

    <div class="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 md:p-6">
        <div
            v-if="error"
            class="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800"
        >
            <p class="font-semibold">{{ error }}</p>
            <Button
                class="mt-3"
                size="sm"
                variant="outline"
                @click="loadBooking"
            >
                Try again
            </Button>
        </div>

        <template v-else-if="loading || !booking">
            <Skeleton class="h-40 w-full rounded-2xl" />
            <Skeleton class="h-64 w-full rounded-2xl" />
        </template>

        <template v-else>
            <div
                class="flex flex-col justify-between gap-4 sm:flex-row sm:items-center"
            >
                <div>
                    <div class="flex items-center gap-2">
                        <span class="font-mono text-xs text-muted-foreground">
                            {{ booking.reference }}
                        </span>
                        <StatusBadge :status="booking.status" size="sm" />
                    </div>
                    <h1 class="mt-1 text-2xl font-bold tracking-tight">
                        {{ booking.package.name }} · {{ booking.client.name }}
                    </h1>
                    <p class="text-sm text-muted-foreground">
                        {{ booking.travellers_count }} traveller{{
                            booking.travellers_count === 1 ? '' : 's'
                        }}
                        · {{ titleCase(booking.season) }} season
                    </p>
                </div>

                <div class="flex flex-wrap items-center gap-2">
                    <Button
                        v-if="canEdit && !isClosed"
                        variant="outline"
                        size="sm"
                        @click="openEdit"
                    >
                        <Edit3 class="mr-1.5 size-3.5" />
                        Edit booking
                    </Button>
                    <Button
                        variant="outline"
                        size="sm"
                        @click="reminderOpen = true"
                    >
                        <Bell class="mr-1.5 size-3.5" />
                        Send reminder
                    </Button>
                    <Link
                        v-if="canPay"
                        :href="`/bookings/${booking.id}/payment`"
                    >
                        <Button
                            size="sm"
                            class="bg-[#0E6B5C] text-white hover:bg-[#0A4C42]"
                        >
                            <Wallet class="mr-1.5 size-3.5" />
                            {{
                                booking.deposit_paid
                                    ? 'Record tranche'
                                    : 'Collect deposit'
                            }}
                        </Button>
                    </Link>
                </div>
            </div>

            <div class="grid gap-6 lg:grid-cols-12">
                <div class="space-y-6 lg:col-span-7">
                    <TagCard
                        :tag-number="booking.tag_number"
                        :qr-payload="
                            booking.tag_number ? tagQrPayload(booking) : null
                        "
                        :issued-at="booking.tag_issued_at"
                        :balance="booking.balance"
                        :pending="!booking.deposit_paid"
                    />

                    <div
                        v-if="booking.status === 'cancelled'"
                        class="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"
                    >
                        <XCircle class="mt-0.5 size-5 shrink-0" />
                        <div>
                            <p class="font-semibold">Booking cancelled</p>
                            <p class="text-xs">
                                {{
                                    booking.cancellation_reason ||
                                    'This booking has been cancelled.'
                                }}
                            </p>
                        </div>
                    </div>
                    <div
                        v-else-if="!booking.deposit_paid && !isClosed"
                        class="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
                    >
                        <ShieldAlert class="mt-0.5 size-5 shrink-0" />
                        <div>
                            <p class="font-semibold">Deposit floor not met</p>
                            <p class="text-xs">
                                Collect at least
                                {{ formatNaira(booking.minimum_deposit) }}
                                ({{ booking.deposit_percent }}%) to unlock the
                                official manifest tag.
                            </p>
                        </div>
                    </div>

                    <Card>
                        <CardContent class="space-y-4 p-5">
                            <BookingProgress :booking="booking" />

                            <div class="divide-y pt-2 text-sm">
                                <div class="flex justify-between py-2">
                                    <span class="text-muted-foreground">
                                        Traveller record
                                    </span>
                                    <Link
                                        :href="`/clients/${booking.client.id}`"
                                        class="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
                                    >
                                        {{ booking.client.name }}
                                        <ArrowUpRight class="size-3.5" />
                                    </Link>
                                </div>
                                <div class="flex justify-between py-2">
                                    <span class="text-muted-foreground">
                                        Rate per person
                                    </span>
                                    <span class="font-semibold">
                                        {{
                                            formatNaira(
                                                booking.per_person_price,
                                            )
                                        }}
                                    </span>
                                </div>
                                <div class="flex justify-between py-2">
                                    <span class="text-muted-foreground">
                                        Contracted total
                                    </span>
                                    <span class="font-bold">
                                        {{ formatNaira(booking.total_amount) }}
                                    </span>
                                </div>
                                <div
                                    v-if="booking.airline"
                                    class="flex justify-between py-2"
                                >
                                    <span class="text-muted-foreground">
                                        Airline
                                    </span>
                                    <span class="font-semibold">
                                        {{ booking.airline.name }} ({{
                                            booking.airline.iata_code
                                        }})
                                    </span>
                                </div>
                                <div
                                    v-if="booking.hotel"
                                    class="flex justify-between py-2"
                                >
                                    <span class="text-muted-foreground">
                                        Hotel
                                    </span>
                                    <span class="font-semibold">
                                        {{ booking.hotel.name }}
                                    </span>
                                </div>
                                <div class="flex justify-between py-2">
                                    <span
                                        class="flex items-center gap-1.5 text-muted-foreground"
                                    >
                                        <CalendarDays class="size-3.5" />
                                        Dates
                                    </span>
                                    <span class="font-semibold">
                                        {{
                                            booking.departure_date
                                                ? formatDate(
                                                      booking.departure_date,
                                                      'long',
                                                  )
                                                : 'Pending'
                                        }}
                                        <template v-if="booking.return_date">
                                            →
                                            {{
                                                formatDate(
                                                    booking.return_date,
                                                    'long',
                                                )
                                            }}
                                        </template>
                                    </span>
                                </div>
                                <div class="flex justify-between py-2">
                                    <span
                                        class="flex items-center gap-1.5 text-muted-foreground"
                                    >
                                        <Users class="size-3.5" /> Desk agent
                                    </span>
                                    <span class="font-semibold">
                                        {{
                                            booking.staff
                                                ? `${booking.staff.name} (${staffCode(booking.staff.id)})`
                                                : 'Unassigned'
                                        }}
                                    </span>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <!-- Payment Ledger -->
                    <Card>
                        <CardContent class="space-y-4 p-5">
                            <div class="flex items-center justify-between">
                                <h2 class="text-lg font-bold">
                                    Payment Ledger ({{
                                        booking.payments?.length ?? 0
                                    }})
                                </h2>
                                <Link
                                    v-if="canPay"
                                    :href="`/bookings/${booking.id}/payment`"
                                >
                                    <Button size="sm" variant="outline">
                                        Post payment
                                    </Button>
                                </Link>
                            </div>

                            <div
                                v-if="!booking.payments?.length"
                                class="flex flex-col items-center gap-2 py-6 text-center"
                            >
                                <CreditCard
                                    class="size-7 text-muted-foreground"
                                />
                                <p class="text-sm font-semibold">
                                    No payments posted yet
                                </p>
                            </div>

                            <div v-else class="divide-y">
                                <Link
                                    v-for="payment in booking.payments"
                                    :key="payment.id"
                                    :href="`/bookings/${booking.id}/receipt/${payment.id}`"
                                    class="flex items-center justify-between gap-3 py-3 transition hover:bg-muted/30"
                                >
                                    <div>
                                        <p class="text-sm font-semibold">
                                            {{ paymentTypeLabel(payment.type) }}
                                        </p>
                                        <p class="text-xs text-muted-foreground">
                                            {{
                                                formatDateTime(payment.paid_at)
                                            }}
                                            · {{ methodLabel(payment.method) }}
                                            <template v-if="payment.reference">
                                                · {{ payment.reference }}
                                            </template>
                                        </p>
                                        <p
                                            class="text-[11px] text-muted-foreground"
                                        >
                                            {{
                                                payment.receipt_number ??
                                                'Receipt pending'
                                            }}
                                            <template v-if="payment.staff">
                                                · posted by
                                                {{ payment.staff.name }}
                                            </template>
                                        </p>
                                    </div>
                                    <div class="text-right">
                                        <p
                                            class="font-bold"
                                            :class="
                                                payment.type === 'refund'
                                                    ? 'text-rose-600'
                                                    : 'text-emerald-700'
                                            "
                                        >
                                            {{
                                                payment.type === 'refund'
                                                    ? '−'
                                                    : '+'
                                            }}{{ formatNaira(payment.amount) }}
                                        </p>
                                        <span
                                            class="text-[11px] text-muted-foreground"
                                        >
                                            View receipt →
                                        </span>
                                    </div>
                                </Link>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <!-- Right Column: Travel Readiness, Attachments, Actions -->
                <div class="space-y-6 lg:col-span-5">
                    <Card>
                        <CardContent class="space-y-4 p-5">
                            <div class="flex items-center justify-between">
                                <h2 class="text-base font-bold">
                                    Travel Readiness
                                </h2>
                                <Button
                                    v-if="canEdit && !isClosed"
                                    size="sm"
                                    variant="outline"
                                    @click="openTravel"
                                >
                                    Update status
                                </Button>
                            </div>

                            <div class="divide-y text-sm">
                                <div
                                    class="flex items-center justify-between py-2.5"
                                >
                                    <span class="flex items-center gap-2">
                                        <FileCheck2
                                            class="size-4 text-emerald-600"
                                        />
                                        Visa
                                    </span>
                                    <StatusBadge
                                        :status="booking.visa_status"
                                        size="sm"
                                    />
                                </div>
                                <div
                                    class="flex items-center justify-between py-2.5"
                                >
                                    <span class="flex items-center gap-2">
                                        <Plane
                                            class="size-4 text-emerald-600"
                                        />
                                        Flight
                                    </span>
                                    <StatusBadge
                                        :status="booking.flight_status"
                                        size="sm"
                                    />
                                </div>
                                <div
                                    class="flex items-center justify-between py-2.5"
                                >
                                    <span class="flex items-center gap-2">
                                        <Hotel
                                            class="size-4 text-emerald-600"
                                        />
                                        Hotel
                                    </span>
                                    <StatusBadge
                                        :status="booking.hotel_status"
                                        size="sm"
                                    />
                                </div>
                            </div>

                            <div
                                v-if="booking.travel_updates?.length"
                                class="space-y-2 border-t pt-3"
                            >
                                <p
                                    class="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase"
                                >
                                    Update history
                                </p>
                                <div
                                    v-for="u in booking.travel_updates.slice(
                                        0,
                                        5,
                                    )"
                                    :key="u.id"
                                    class="rounded-lg bg-muted/40 p-2.5 text-xs"
                                >
                                    <div
                                        class="flex items-center justify-between gap-2"
                                    >
                                        <span class="font-semibold">
                                            {{ titleCase(u.type) }} →
                                            {{ titleCase(u.status) }}
                                        </span>
                                        <span class="text-muted-foreground">
                                            {{ formatDateTime(u.created_at) }}
                                        </span>
                                    </div>
                                    <p
                                        v-if="u.notes"
                                        class="mt-1 text-muted-foreground"
                                    >
                                        {{ u.notes }}
                                    </p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardContent class="space-y-4 p-5">
                            <div class="flex items-center justify-between">
                                <h2 class="text-base font-bold">
                                    Documents &amp; Reminders
                                </h2>
                                <Link
                                    :href="`/clients/${booking.client.id}`"
                                    class="text-xs font-semibold text-emerald-700 hover:underline"
                                >
                                    Client record →
                                </Link>
                            </div>

                            <div class="space-y-2 text-xs">
                                <p class="font-semibold text-muted-foreground">
                                    Documents ({{
                                        booking.documents?.length ?? 0
                                    }})
                                </p>
                                <p
                                    v-if="!booking.documents?.length"
                                    class="text-muted-foreground"
                                >
                                    Upload passport scans from the client
                                    record.
                                </p>
                                <a
                                    v-for="doc in booking.documents ?? []"
                                    :key="doc.id"
                                    :href="doc.download_url"
                                    target="_blank"
                                    rel="noopener"
                                    class="flex items-center justify-between rounded-lg border p-2 hover:bg-muted/40"
                                >
                                    <span class="flex items-center gap-2">
                                        <FileText
                                            class="size-3.5 text-emerald-600"
                                        />
                                        {{ doc.original_name }} ({{
                                            documentTypeLabel(doc.type)
                                        }}, {{ fileSize(doc.size) }})
                                    </span>
                                    <ArrowUpRight class="size-3.5" />
                                </a>
                            </div>

                            <div class="space-y-2 border-t pt-3 text-xs">
                                <p class="font-semibold text-muted-foreground">
                                    Reminders ({{
                                        booking.reminders?.length ?? 0
                                    }})
                                </p>
                                <p
                                    v-if="!booking.reminders?.length"
                                    class="text-muted-foreground"
                                >
                                    No balance reminders dispatched yet.
                                </p>
                                <div
                                    v-for="r in booking.reminders ?? []"
                                    :key="r.id"
                                    class="space-y-1 rounded-lg border bg-muted/30 p-2.5"
                                >
                                    <div
                                        class="flex items-center justify-between gap-2"
                                    >
                                        <span class="font-bold uppercase">
                                            {{ r.channel }}
                                        </span>
                                        <StatusBadge
                                            :status="r.status"
                                            size="sm"
                                        />
                                    </div>
                                    <p class="text-muted-foreground">
                                        {{ r.message }}
                                    </p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <div v-if="canRefund && !isClosed" class="flex gap-2">
                        <Button
                            v-if="booking.amount_paid > 0"
                            variant="outline"
                            class="flex-1"
                            @click="refundOpen = true"
                        >
                            <RotateCcw class="mr-1.5 size-4" />
                            Issue refund
                        </Button>
                        <Button
                            variant="destructive"
                            class="flex-1"
                            @click="cancelOpen = true"
                        >
                            <XCircle class="mr-1.5 size-4" />
                            Cancel booking
                        </Button>
                    </div>
                </div>
            </div>
        </template>

        <!-- Travel Readiness Dialog -->
        <Dialog v-model:open="travelOpen">
            <DialogContent class="max-w-md">
                <DialogHeader>
                    <DialogTitle>Update travel readiness</DialogTitle>
                    <DialogDescription>
                        Update visa, flight, or hotel milestones.
                    </DialogDescription>
                </DialogHeader>
                <div class="space-y-4 py-2">
                    <p
                        v-if="travelError"
                        class="rounded bg-rose-50 p-2 text-xs text-rose-700"
                    >
                        {{ travelError }}
                    </p>
                    <div class="space-y-1.5">
                        <Label>Visa status</Label>
                        <div class="flex flex-wrap gap-1.5">
                            <button
                                v-for="v in visaOptions"
                                :key="v"
                                type="button"
                                class="rounded-full border px-3 py-1 text-xs font-semibold"
                                :class="
                                    visa === v
                                        ? 'border-[#0D1B2A] bg-[#0D1B2A] text-white'
                                        : 'border-border'
                                "
                                @click="visa = v"
                            >
                                {{ titleCase(v) }}
                            </button>
                        </div>
                    </div>
                    <div class="space-y-1.5">
                        <Label>Flight status</Label>
                        <div class="flex flex-wrap gap-1.5">
                            <button
                                v-for="f in flightOptions"
                                :key="f"
                                type="button"
                                class="rounded-full border px-3 py-1 text-xs font-semibold"
                                :class="
                                    flight === f
                                        ? 'border-[#0D1B2A] bg-[#0D1B2A] text-white'
                                        : 'border-border'
                                "
                                @click="flight = f"
                            >
                                {{ titleCase(f) }}
                            </button>
                        </div>
                    </div>
                    <div class="space-y-1.5">
                        <Label>Hotel status</Label>
                        <div class="flex flex-wrap gap-1.5">
                            <button
                                v-for="h in hotelOptions"
                                :key="h"
                                type="button"
                                class="rounded-full border px-3 py-1 text-xs font-semibold"
                                :class="
                                    hotel === h
                                        ? 'border-[#0D1B2A] bg-[#0D1B2A] text-white'
                                        : 'border-border'
                                "
                                @click="hotel = h"
                            >
                                {{ titleCase(h) }}
                            </button>
                        </div>
                    </div>
                    <div class="grid gap-1">
                        <Label>Note (optional)</Label>
                        <Input
                            v-model="travelNote"
                            placeholder="Embassy appointment confirmed…"
                        />
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" @click="travelOpen = false">
                        Cancel
                    </Button>
                    <Button :disabled="savingTravel" @click="submitTravel">
                        <BadgeCheck class="mr-1.5 size-4" />
                        {{ savingTravel ? 'Saving…' : 'Save statuses' }}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>

        <!-- Edit Booking Dialog -->
        <Dialog v-model:open="editOpen">
            <DialogContent class="max-w-md">
                <DialogHeader>
                    <DialogTitle>Edit booking</DialogTitle>
                    <DialogDescription>
                        Recalculates contracted total when cohort or season
                        changes.
                    </DialogDescription>
                </DialogHeader>
                <div class="space-y-3 py-2">
                    <p
                        v-if="editError"
                        class="rounded bg-rose-50 p-2 text-xs text-rose-700"
                    >
                        {{ editError }}
                    </p>
                    <div class="grid gap-1">
                        <Label>Travellers count</Label>
                        <Input
                            v-model.number="travellers"
                            type="number"
                            min="1"
                        />
                    </div>
                    <div class="space-y-1">
                        <Label>Season</Label>
                        <div class="flex flex-wrap gap-1.5">
                            <button
                                v-for="s in seasonOptions"
                                :key="s"
                                type="button"
                                class="rounded-full border px-3 py-1 text-xs font-semibold"
                                :class="
                                    season === s
                                        ? 'border-[#0D1B2A] bg-[#0D1B2A] text-white'
                                        : 'border-border'
                                "
                                @click="season = s"
                            >
                                {{ titleCase(s) }}
                            </button>
                        </div>
                    </div>
                    <div class="grid gap-3 sm:grid-cols-2">
                        <div class="grid gap-1">
                            <Label>Departure</Label>
                            <Input v-model="departureDate" type="date" />
                        </div>
                        <div class="grid gap-1">
                            <Label>Return</Label>
                            <Input v-model="returnDate" type="date" />
                        </div>
                    </div>
                    <div class="grid gap-1">
                        <Label>Notes</Label>
                        <Input v-model="bookingNotes" />
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" @click="editOpen = false">
                        Cancel
                    </Button>
                    <Button :disabled="savingEdit" @click="submitEdit">
                        {{ savingEdit ? 'Saving…' : 'Update booking' }}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>

        <!-- Reminder Dialog -->
        <Dialog v-model:open="reminderOpen">
            <DialogContent class="max-w-md">
                <DialogHeader>
                    <DialogTitle>Send balance reminder</DialogTitle>
                    <DialogDescription>
                        Logs an audit-stamped reminder and opens the share URL.
                    </DialogDescription>
                </DialogHeader>
                <div class="space-y-3 py-2">
                    <div class="flex gap-2">
                        <button
                            type="button"
                            class="rounded-full border px-3 py-1 text-xs font-semibold"
                            :class="
                                reminderChannel === 'whatsapp'
                                    ? 'border-[#0D1B2A] bg-[#0D1B2A] text-white'
                                    : 'border-border'
                            "
                            @click="reminderChannel = 'whatsapp'"
                        >
                            WhatsApp
                        </button>
                        <button
                            type="button"
                            class="rounded-full border px-3 py-1 text-xs font-semibold"
                            :class="
                                reminderChannel === 'sms'
                                    ? 'border-[#0D1B2A] bg-[#0D1B2A] text-white'
                                    : 'border-border'
                            "
                            @click="reminderChannel = 'sms'"
                        >
                            SMS
                        </button>
                    </div>
                    <div class="grid gap-1">
                        <Label>Custom message (optional)</Label>
                        <Input
                            v-model="reminderMessage"
                            placeholder="Leave blank for standard balance template"
                        />
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" @click="reminderOpen = false">
                        Cancel
                    </Button>
                    <Button
                        :disabled="sendingReminder"
                        @click="submitReminder"
                    >
                        <MessageCircle class="mr-1.5 size-4" />
                        {{ sendingReminder ? 'Sending…' : 'Queue & open' }}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>

        <!-- Refund Dialog -->
        <Dialog v-model:open="refundOpen">
            <DialogContent class="max-w-md">
                <DialogHeader>
                    <DialogTitle>Issue refund</DialogTitle>
                    <DialogDescription>
                        Up to {{ formatNaira(booking?.amount_paid ?? 0) }}
                        currently settled.
                    </DialogDescription>
                </DialogHeader>
                <div class="space-y-3 py-2">
                    <p
                        v-if="refundError"
                        class="rounded bg-rose-50 p-2 text-xs text-rose-700"
                    >
                        {{ refundError }}
                    </p>
                    <div class="grid gap-1">
                        <Label>Refund amount (₦) *</Label>
                        <Input v-model="refundAmount" type="number" />
                    </div>
                    <div class="flex flex-wrap gap-1.5">
                        <button
                            v-for="m in methods"
                            :key="m"
                            type="button"
                            class="rounded-full border px-2.5 py-1 text-xs font-semibold"
                            :class="
                                refundMethod === m
                                    ? 'border-[#0D1B2A] bg-[#0D1B2A] text-white'
                                    : 'border-border'
                            "
                            @click="refundMethod = m"
                        >
                            {{ titleCase(m) }}
                        </button>
                    </div>
                    <div class="grid gap-1">
                        <Label>Settlement reference</Label>
                        <Input v-model="refundRef" placeholder="REF-2026-..." />
                    </div>
                    <div class="grid gap-1">
                        <Label>Reason *</Label>
                        <Input
                            v-model="refundReason"
                            placeholder="Reason for refund"
                        />
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" @click="refundOpen = false">
                        Cancel
                    </Button>
                    <Button
                        variant="destructive"
                        :disabled="savingRefund"
                        @click="submitRefund"
                    >
                        {{ savingRefund ? 'Posting…' : 'Record refund' }}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>

        <!-- Cancel Booking Dialog -->
        <Dialog v-model:open="cancelOpen">
            <DialogContent class="max-w-md">
                <DialogHeader>
                    <DialogTitle>Cancel booking</DialogTitle>
                    <DialogDescription>
                        Releases allocated package slots and stamps the audit
                        trail.
                    </DialogDescription>
                </DialogHeader>
                <div class="space-y-3 py-2">
                    <p
                        v-if="cancelError"
                        class="rounded bg-rose-50 p-2 text-xs text-rose-700"
                    >
                        {{ cancelError }}
                    </p>
                    <div class="grid gap-1">
                        <Label>Cancellation reason *</Label>
                        <Input
                            v-model="cancelReason"
                            placeholder="Client withdrew, visa declined, etc."
                        />
                    </div>
                    <div
                        v-if="(booking?.amount_paid ?? 0) > 0"
                        class="space-y-3"
                    >
                        <div class="grid gap-1">
                            <Label>Refund amount (₦, optional)</Label>
                            <Input v-model="cancelRefund" type="number" />
                        </div>
                        <div class="grid gap-1">
                            <Label>Refund reference</Label>
                            <Input v-model="cancelRef" />
                        </div>
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" @click="cancelOpen = false">
                        Close
                    </Button>
                    <Button
                        variant="destructive"
                        :disabled="savingCancel"
                        @click="submitCancel"
                    >
                        {{
                            savingCancel
                                ? 'Cancelling…'
                                : 'Confirm cancellation'
                        }}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    </div>
</template>
