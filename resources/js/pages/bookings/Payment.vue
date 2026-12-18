<script setup lang="ts">
import { Head, Link, router } from '@inertiajs/vue3';
import {
    BadgeCheck,
    Banknote,
    CheckCircle,
    ChevronRight,
    ClipboardPaste,
    CreditCard,
    ExternalLink,
    Landmark,
    Lock,
    Receipt,
    ShieldCheck,
    Smartphone,
    Wallet,
} from '@lucide/vue';
import { computed, onMounted, ref } from 'vue';
import { toast } from 'vue-sonner';
import QrCodeSvg from '@/components/steadfasttech/QrCodeSvg.vue';
import StatusBadge from '@/components/steadfasttech/StatusBadge.vue';
import TagCard from '@/components/steadfasttech/TagCard.vue';
import { Button } from '@/components/ui/button';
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
    formatNaira,
    methodLabel,
    staffCode,
    tagQrPayload,
    todayISO,
} from '@/lib/format';
import type { Booking, Payment, PaymentMethod } from '@/types/steadfasttech';

const props = defineProps<{
    bookingId: number;
}>();

defineOptions({
    layout: {
        breadcrumbs: [
            { title: 'Dashboard', href: '/dashboard' },
            { title: 'Bookings', href: '/bookings' },
            { title: 'Payment Gate', href: '#' },
        ],
    },
});

const { user } = useRole();

const loading = ref(true);
const loadError = ref<string | null>(null);
const booking = ref<Booking | null>(null);

const channelMode = ref<'nabroll' | 'desk'>('nabroll');
const amount = ref('');
const method = ref<PaymentMethod>('transfer');
const reference = ref('');
const paidAt = ref(todayISO());
const notes = ref('');
const error = ref<string | null>(null);
const submitting = ref(false);
const pendingRef = ref<string | null>(null);
const pendingUrl = ref<string | null>(null);
const verifying = ref(false);

const success = ref<{
    tagIssued: boolean;
    tagNumber: string | null;
    qrPayload: string | null;
    receiptNumber: string | null;
    receiptId: number;
    amount: number;
    balance: number;
} | null>(null);

const isDeposit = computed(
    () => !booking.value?.payments?.some((p) => p.type !== 'refund'),
);
const numericAmount = computed(
    () => Number(amount.value.replace(/[^\d.]/g, '')) || 0,
);
const floor = computed(() => booking.value?.minimum_deposit ?? 0);
const floorPercent = computed(() => booking.value?.deposit_percent ?? 30);
const totalShare = computed(() =>
    booking.value?.total_amount
        ? Math.min(
              100,
              (numericAmount.value / booking.value.total_amount) * 100,
          )
        : 0,
);
const meetsFloor = computed(
    () => !isDeposit.value || numericAmount.value + 0.01 >= floor.value,
);
const exceedsBalance = computed(
    () =>
        Boolean(booking.value) &&
        numericAmount.value > (booking.value?.balance ?? 0) + 0.01,
);
const projectedBalance = computed(() =>
    Math.max(0, (booking.value?.balance ?? 0) - numericAmount.value),
);
const yearTwoDigits = String(new Date().getFullYear()).slice(-2);
const previewSequence = computed(
    () =>
        booking.value?.tag_number ??
        `${booking.value?.package.code ?? 'PKG'}-${yearTwoDigits}-NEXT`,
);

const deskMethods: {
    value: PaymentMethod;
    label: string;
    icon: typeof Banknote;
}[] = [
    { value: 'transfer', label: 'Transfer', icon: Landmark },
    { value: 'cash', label: 'Cash', icon: Banknote },
    { value: 'pos', label: 'POS', icon: Wallet },
    { value: 'card', label: 'Card', icon: CreditCard },
    { value: 'ussd', label: 'USSD', icon: Smartphone },
];

async function loadBooking() {
    loading.value = true;
    loadError.value = null;
    try {
        const data = await api.bookings.get(props.bookingId);
        booking.value = data;
        const firstDeposit = !data.payments?.some((p) => p.type !== 'refund');
        amount.value = firstDeposit
            ? String(Math.round(data.minimum_deposit))
            : String(Math.round(data.balance));
    } catch (err) {
        loadError.value =
            err instanceof Error ? err.message : 'Booking not found.';
    } finally {
        loading.value = false;
    }
}

onMounted(() => {
    void loadBooking();
});

async function pasteReference() {
    try {
        const text = await navigator.clipboard.readText();
        if (text.trim()) {
            reference.value = text.trim().toUpperCase();
            toast.info('Reference pasted.');
        }
    } catch {
        toast.error('Clipboard permission denied.');
    }
}

async function handleSuccessPayment(
    payment: Payment,
    freshBooking: Booking,
    tagObj?: { tag_number: string; qr_payload: string },
) {
    const beforeTag = booking.value?.tag_number;
    booking.value = freshBooking;
    pendingRef.value = null;
    pendingUrl.value = null;
    success.value = {
        tagIssued:
            !beforeTag &&
            Boolean(tagObj?.tag_number ?? freshBooking.tag_number),
        tagNumber: tagObj?.tag_number ?? freshBooking.tag_number,
        qrPayload:
            tagObj?.qr_payload ??
            (freshBooking.tag_number ? tagQrPayload(freshBooking) : null),
        receiptNumber: payment.receipt_number,
        receiptId: payment.id,
        amount: payment.amount,
        balance: freshBooking.balance,
    };
    toast.success(
        success.value.tagIssued && success.value.tagNumber
            ? `Deposit accepted. Tag ${success.value.tagNumber} issued.`
            : 'Payment posted to the ledger.',
    );
}

async function initiateNabroll() {
    if (!booking.value) {
        return;
    }
    submitting.value = true;
    error.value = null;
    try {
        const tx = await api.nabroll.initiate(booking.value.id, {
            amount: numericAmount.value,
        });
        if (!tx.payment_url) {
            throw new ApiError('NABRoll did not return a checkout URL.');
        }
        pendingRef.value = tx.transaction_ref;
        pendingUrl.value = tx.payment_url;
        window.open(tx.payment_url, '_blank', 'noopener');
        toast.info(
            'NABRoll checkout opened. Click Verify once the client completes payment.',
        );
    } catch (err) {
        const apiErr = err as ApiError;
        error.value =
            apiErr.firstError?.() ??
            apiErr.message ??
            'Could not initiate NABRoll payment.';
    } finally {
        submitting.value = false;
    }
}

async function verifyNabroll() {
    if (!pendingRef.value || !booking.value) {
        return;
    }
    verifying.value = true;
    error.value = null;
    try {
        const res = await api.nabroll.verify(pendingRef.value);
        if (res.payment) {
            const fresh = await api.bookings.get(booking.value.id);
            await handleSuccessPayment(res.payment, fresh);
        } else {
            toast.info(
                'Payment not confirmed yet. Retry verification once completed.',
            );
        }
    } catch (err) {
        const apiErr = err as ApiError;
        error.value =
            apiErr.firstError?.() ??
            apiErr.message ??
            'Could not verify payment.';
    } finally {
        verifying.value = false;
    }
}

async function submitDeskPayment() {
    if (!booking.value) {
        return;
    }
    submitting.value = true;
    error.value = null;
    try {
        const res = await api.bookings.pay(booking.value.id, {
            amount: numericAmount.value,
            method: method.value,
            reference: reference.value.trim() || null,
            paid_at: paidAt.value || null,
            notes: notes.value.trim() || null,
        });
        await handleSuccessPayment(res.data, res.booking, res.tag);
    } catch (err) {
        const apiErr = err as ApiError;
        error.value =
            apiErr.firstError?.() ??
            apiErr.message ??
            'Could not post payment.';
    } finally {
        submitting.value = false;
    }
}

function submit() {
    error.value = null;
    if (numericAmount.value < 1) {
        error.value = 'Enter the amount tendered at the desk.';
        return;
    }
    if (!meetsFloor.value) {
        error.value = `The minimum initial deposit is ${formatNaira(floor.value)} (${floorPercent.value}%).`;
        return;
    }
    if (exceedsBalance.value) {
        error.value = `This exceeds the outstanding balance of ${formatNaira(booking.value?.balance ?? 0)}.`;
        return;
    }
    if (channelMode.value === 'nabroll') {
        if (pendingRef.value) {
            void verifyNabroll();
        } else {
            void initiateNabroll();
        }
    } else {
        void submitDeskPayment();
    }
}
</script>

<template>
    <Head title="Deposit & Tag Gate" />

    <div
        class="mx-auto flex w-full max-w-[1440px] flex-col gap-space-xl p-4 md:p-6"
    >
        <!-- Load error -->
        <div
            v-if="loadError"
            class="border-error/30 rounded-xl border bg-error-container/40 p-5 font-body-sm text-body-sm text-on-error-container"
        >
            <p class="font-headline-sm text-headline-sm">{{ loadError }}</p>
            <Button
                class="mt-3"
                size="sm"
                variant="outline"
                @click="loadBooking"
            >
                Retry
            </Button>
        </div>

        <!-- Loading -->
        <template v-else-if="loading || !booking">
            <Skeleton class="h-36 w-full rounded-xl" />
            <Skeleton class="h-64 w-full rounded-xl" />
        </template>

        <template v-else>
            <!-- Gate banner -->
            <section
                class="rounded-xl border border-outline-variant bg-surface-container-lowest p-5"
            >
                <div
                    class="flex flex-col gap-4 border-b border-outline-variant pb-4 lg:flex-row lg:items-center lg:justify-between"
                >
                    <div class="space-y-1">
                        <div class="flex flex-wrap items-center gap-2.5">
                            <span
                                class="rounded bg-primary-fixed px-2 py-0.5 font-label-caption text-label-caption text-on-primary-fixed-variant uppercase"
                            >
                                {{ isDeposit ? 'Gate 3 of 4' : 'Tranche Post' }}
                            </span>
                            <span
                                class="inline-flex items-center gap-1.5 rounded-full border border-primary-fixed-dim bg-primary-fixed px-2.5 py-0.5 font-label-tag text-label-tag text-on-primary-fixed-variant"
                            >
                                <span
                                    class="size-1.5 rounded-full bg-primary-container"
                                />
                                {{
                                    channelMode === 'nabroll'
                                        ? 'NABRoll Secured'
                                        : 'Desk Settlement'
                                }}
                            </span>
                            <StatusBadge :status="booking.status" size="sm" />
                        </div>
                        <h1
                            class="font-headline-lg text-headline-lg text-on-surface"
                        >
                            {{
                                isDeposit
                                    ? 'Validation & Tag Allocator'
                                    : 'Record Tranche'
                            }}
                        </h1>
                        <p
                            class="font-body-md text-body-md text-on-surface-variant"
                        >
                            {{
                                isDeposit
                                    ? 'Initial deposit gate · official manifest tag generation'
                                    : 'Post a verified tranche against the client ledger'
                            }}
                        </p>
                    </div>

                    <!-- Gate stepper -->
                    <div class="flex flex-wrap items-center gap-2">
                        <div
                            class="flex items-center gap-1.5 rounded-lg border border-outline-variant bg-surface-container-low px-2.5 py-1.5"
                        >
                            <CheckCircle
                                class="size-4 text-primary-container"
                            />
                            <span
                                class="font-body-sm text-body-sm text-on-surface-variant"
                                >KYC</span
                            >
                        </div>
                        <ChevronRight class="size-4 text-outline-variant" />
                        <div
                            class="flex items-center gap-1.5 rounded-lg border border-outline-variant bg-surface-container-low px-2.5 py-1.5"
                        >
                            <CheckCircle
                                class="size-4 text-primary-container"
                            />
                            <span
                                class="font-body-sm text-body-sm text-on-surface-variant"
                                >Package</span
                            >
                        </div>
                        <ChevronRight class="size-4 text-outline-variant" />
                        <div
                            class="flex items-center gap-1.5 rounded-lg bg-primary-container px-2.5 py-1.5 text-on-primary"
                        >
                            <span class="font-label-numeric text-label-numeric"
                                >3</span
                            >
                            <span
                                class="font-body-sm text-body-sm font-semibold"
                                >Deposit</span
                            >
                        </div>
                        <ChevronRight class="size-4 text-outline-variant" />
                        <div
                            class="flex items-center gap-1.5 rounded-lg border border-outline-variant bg-surface-container-low px-2.5 py-1.5 opacity-70"
                        >
                            <span
                                class="font-label-numeric text-label-numeric text-on-surface-variant"
                                >4</span
                            >
                            <span
                                class="font-body-sm text-body-sm text-on-surface-variant"
                                >Visa</span
                            >
                        </div>
                    </div>
                </div>

                <!-- Principal summary strip -->
                <div
                    class="grid grid-cols-1 gap-4 pt-4 sm:grid-cols-2 lg:grid-cols-5"
                >
                    <div>
                        <p
                            class="font-label-caption text-label-caption text-on-surface-variant uppercase"
                        >
                            Principal Client
                        </p>
                        <p
                            class="mt-0.5 font-headline-sm text-headline-sm text-on-surface"
                        >
                            {{ booking.client.name }}
                        </p>
                    </div>
                    <div>
                        <p
                            class="font-label-caption text-label-caption text-on-surface-variant uppercase"
                        >
                            ID / NIN
                        </p>
                        <p
                            class="mt-1 inline-block rounded border border-outline-variant bg-surface-container-low px-2 py-0.5 font-label-tag text-label-tag text-on-surface"
                        >
                            {{ booking.client.id_type }}
                            {{ booking.client.id_number }}
                        </p>
                    </div>
                    <div>
                        <p
                            class="font-label-caption text-label-caption text-on-surface-variant uppercase"
                        >
                            Party Size
                        </p>
                        <p
                            class="mt-0.5 font-headline-sm text-headline-sm text-on-surface"
                        >
                            {{ booking.travellers_count }} Travellers
                        </p>
                    </div>
                    <div>
                        <p
                            class="font-label-caption text-label-caption text-on-surface-variant uppercase"
                        >
                            Allocated Tier
                        </p>
                        <p
                            class="mt-0.5 flex items-center gap-1.5 font-headline-sm text-headline-sm text-tertiary"
                        >
                            {{ booking.package.name }}
                        </p>
                    </div>
                    <div class="lg:text-right">
                        <p
                            class="font-label-caption text-label-caption text-on-surface-variant uppercase"
                        >
                            Total Package Cost
                        </p>
                        <p
                            class="mt-0.5 font-headline-md font-label-numeric text-headline-md text-on-surface"
                        >
                            {{ formatNaira(booking.total_amount) }}
                        </p>
                    </div>
                </div>
            </section>

            <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                <!-- Left column -->
                <div class="space-y-5 lg:col-span-7">
                    <!-- Deposit threshold policy -->
                    <div
                        v-if="isDeposit"
                        class="flex items-start gap-3 rounded-xl border border-tertiary-fixed-dim bg-tertiary-fixed p-4"
                    >
                        <ShieldCheck
                            class="mt-0.5 size-5 shrink-0 text-on-tertiary-fixed-variant"
                        />
                        <div>
                            <p
                                class="font-headline-sm text-headline-sm text-on-tertiary-fixed"
                            >
                                Deposit Policy
                            </p>
                            <p
                                class="font-body-md text-body-md text-on-tertiary-fixed-variant"
                            >
                                {{ floorPercent }}% minimum (<span
                                    class="font-label-numeric text-label-numeric"
                                    >{{ formatNaira(floor) }}</span
                                >) to issue the tag.
                            </p>
                        </div>
                    </div>

                    <!-- Monetary entry card -->
                    <div
                        class="space-y-5 rounded-xl border border-outline-variant bg-surface-container-lowest p-5"
                    >
                        <div
                            class="grid grid-cols-3 gap-3 border-b border-outline-variant pb-4 font-body-sm text-body-sm"
                        >
                            <div>
                                <p class="text-on-surface-variant">
                                    Contracted
                                </p>
                                <p
                                    class="mt-0.5 font-label-numeric text-label-numeric text-on-surface"
                                >
                                    {{
                                        formatNaira(booking.total_amount, {
                                            compact: true,
                                        })
                                    }}
                                </p>
                            </div>
                            <div>
                                <p class="text-on-surface-variant">Settled</p>
                                <p
                                    class="mt-0.5 font-label-numeric text-label-numeric text-primary"
                                >
                                    {{
                                        formatNaira(booking.amount_paid, {
                                            compact: true,
                                        })
                                    }}
                                </p>
                            </div>
                            <div class="text-right">
                                <p class="text-on-surface-variant">Balance</p>
                                <p
                                    class="text-error mt-0.5 font-label-numeric text-label-numeric"
                                >
                                    {{
                                        formatNaira(booking.balance, {
                                            compact: true,
                                        })
                                    }}
                                </p>
                            </div>
                        </div>

                        <!-- Amount tendered -->
                        <div class="space-y-2">
                            <div class="flex items-center justify-between">
                                <label
                                    class="font-headline-sm text-headline-sm text-on-surface"
                                    for="amount-tendered"
                                >
                                    Amount
                                </label>
                                <span
                                    v-if="isDeposit"
                                    class="font-body-sm text-body-sm text-on-surface-variant"
                                >
                                    Floor: {{ formatNaira(floor) }}
                                </span>
                            </div>
                            <div class="relative flex items-center">
                                <span
                                    class="absolute left-3.5 font-label-numeric text-[18px] text-on-surface"
                                    >₦</span
                                >
                                <Input
                                    id="amount-tendered"
                                    v-model="amount"
                                    type="number"
                                    class="h-12 border-[1.5px] pr-10 pl-9 font-label-numeric text-[18px]"
                                    :class="
                                        meetsFloor
                                            ? 'border-primary-container'
                                            : 'border-error'
                                    "
                                />
                                <CheckCircle
                                    v-if="meetsFloor"
                                    class="absolute right-3 size-5 text-primary-container"
                                />
                            </div>
                            <p
                                v-if="error"
                                class="text-error font-body-sm text-body-sm font-medium"
                            >
                                {{ error }}
                            </p>
                            <p
                                v-else-if="isDeposit"
                                class="font-body-sm text-body-sm font-medium"
                                :class="
                                    meetsFloor
                                        ? 'text-primary-container'
                                        : 'text-error'
                                "
                            >
                                {{
                                    meetsFloor
                                        ? `+${formatNaira(Math.max(0, numericAmount - floor))} above minimum (${totalShare.toFixed(1)}%)`
                                        : `${formatNaira(Math.max(0, floor - numericAmount))} below ${floorPercent}% minimum (${totalShare.toFixed(1)}%)`
                                }}
                            </p>

                            <div class="flex flex-wrap gap-2 pt-1">
                                <button
                                    v-if="isDeposit"
                                    type="button"
                                    class="rounded-full border border-primary-fixed-dim bg-primary-fixed px-3 py-1 font-label-tag text-label-tag text-on-primary-fixed-variant"
                                    @click="amount = String(Math.round(floor))"
                                >
                                    {{ floorPercent }}% floor ·
                                    {{ formatNaira(floor, { compact: true }) }}
                                </button>
                                <button
                                    type="button"
                                    class="rounded-full border border-outline-variant bg-surface-container-low px-3 py-1 font-label-tag text-label-tag text-on-surface-variant"
                                    @click="
                                        amount = String(
                                            Math.round(booking.balance / 2),
                                        )
                                    "
                                >
                                    Half
                                </button>
                                <button
                                    type="button"
                                    class="rounded-full border border-outline-variant bg-surface-container-low px-3 py-1 font-label-tag text-label-tag text-on-surface-variant"
                                    @click="
                                        amount = String(
                                            Math.round(booking.balance),
                                        )
                                    "
                                >
                                    Full
                                </button>
                            </div>
                        </div>

                        <!-- Progress vs floor -->
                        <div
                            class="space-y-2.5 rounded-lg border border-outline-variant bg-surface-container-low p-4"
                        >
                            <div class="flex items-center justify-between">
                                <span
                                    class="font-body-sm text-body-sm font-medium text-on-surface"
                                >
                                    {{ isDeposit ? 'Progress' : 'Settled' }}
                                </span>
                                <span
                                    class="font-label-numeric text-label-numeric"
                                    :class="
                                        meetsFloor
                                            ? 'text-primary-container'
                                            : 'text-error'
                                    "
                                >
                                    {{ totalShare.toFixed(1) }}%
                                </span>
                            </div>
                            <div
                                class="relative h-3 w-full overflow-hidden rounded-full bg-surface-container-highest"
                            >
                                <div
                                    v-if="isDeposit"
                                    class="absolute top-0 bottom-0 z-10 w-0.5 bg-on-surface"
                                    :style="{ left: `${floorPercent}%` }"
                                    :title="`${floorPercent}% Mandatory Floor (${formatNaira(floor)})`"
                                />
                                <div
                                    class="h-full rounded-full transition-all duration-300"
                                    :class="
                                        meetsFloor
                                            ? 'bg-primary-container'
                                            : 'bg-error'
                                    "
                                    :style="{ width: `${totalShare}%` }"
                                />
                            </div>
                            <div
                                class="flex items-center justify-between font-label-caption text-label-caption text-on-surface-variant"
                            >
                                <span>₦0</span>
                                <span v-if="isDeposit">
                                    {{ floorPercent }}% Floor ({{
                                        formatNaira(floor)
                                    }})
                                </span>
                                <span
                                    >100% ({{
                                        formatNaira(booking.total_amount, {
                                            compact: true,
                                        })
                                    }})</span
                                >
                            </div>
                        </div>

                        <!-- Settlement mode -->
                        <div class="space-y-3">
                            <Label class="font-headline-sm text-headline-sm"
                                >Settlement</Label
                            >
                            <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                <button
                                    type="button"
                                    class="rounded-lg border px-3 py-2.5 text-left transition"
                                    :class="
                                        channelMode === 'nabroll'
                                            ? 'border-primary-container bg-primary-fixed/30'
                                            : 'border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low'
                                    "
                                    @click="channelMode = 'nabroll'"
                                >
                                    <p
                                        class="font-headline-sm text-headline-sm"
                                    >
                                        NABRoll Online
                                    </p>
                                    <p
                                        class="font-body-sm text-body-sm text-on-surface-variant"
                                    >
                                        Card, Bank Transfer or USSD
                                    </p>
                                </button>
                                <button
                                    type="button"
                                    class="rounded-lg border px-3 py-2.5 text-left transition"
                                    :class="
                                        channelMode === 'desk'
                                            ? 'border-primary-container bg-primary-fixed/30'
                                            : 'border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low'
                                    "
                                    @click="channelMode = 'desk'"
                                >
                                    <p
                                        class="font-headline-sm text-headline-sm"
                                    >
                                        Desk Payment
                                    </p>
                                    <p
                                        class="font-body-sm text-body-sm text-on-surface-variant"
                                    >
                                        GTBank Ops, POS, Cash, Reference ID
                                    </p>
                                </button>
                            </div>

                            <!-- NABRoll -->
                            <div
                                v-if="channelMode === 'nabroll'"
                                class="space-y-3 rounded-lg border border-outline-variant bg-surface-container-low p-4"
                            >
                                <p class="font-headline-sm text-headline-sm">
                                    Hosted Checkout
                                </p>
                                <p
                                    class="font-body-sm text-body-sm text-on-surface-variant"
                                >
                                    Opens the secure NABRoll checkout page in a
                                    new tab. Once the traveller pays, click
                                    Verify to stamp the ledger and generate the
                                    tag.
                                </p>
                                <div
                                    v-if="pendingRef"
                                    class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-tertiary-fixed-dim bg-tertiary-fixed p-3 text-on-tertiary-fixed"
                                >
                                    <span class="font-body-sm text-body-sm">
                                        Awaiting
                                        <strong class="font-label-tag">{{
                                            pendingRef
                                        }}</strong>
                                    </span>
                                    <a
                                        v-if="pendingUrl"
                                        :href="pendingUrl"
                                        target="_blank"
                                        rel="noopener"
                                        class="inline-flex items-center gap-1 font-body-sm text-body-sm font-semibold underline"
                                    >
                                        Re-open
                                        <ExternalLink class="size-3" />
                                    </a>
                                </div>
                            </div>

                            <!-- Desk -->
                            <div v-else class="space-y-3">
                                <div class="flex flex-wrap gap-2">
                                    <button
                                        v-for="item in deskMethods"
                                        :key="item.value"
                                        type="button"
                                        class="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-body-sm text-body-sm font-semibold transition"
                                        :class="
                                            method === item.value
                                                ? 'border-primary-container bg-primary-container text-on-primary'
                                                : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low'
                                        "
                                        @click="method = item.value"
                                    >
                                        <component
                                            :is="item.icon"
                                            class="size-3.5"
                                        />
                                        {{ item.label }}
                                    </button>
                                </div>

                                <div class="grid gap-1">
                                    <Label>Reference</Label>
                                    <div class="flex gap-2">
                                        <Input
                                            v-model="reference"
                                            placeholder="e.g. GTB-TRX-2026-981140"
                                            class="font-label-tag uppercase"
                                        />
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            @click="pasteReference"
                                        >
                                            <ClipboardPaste
                                                class="mr-1 size-3.5"
                                            />
                                            Paste
                                        </Button>
                                    </div>
                                </div>

                                <div class="grid gap-3 sm:grid-cols-2">
                                    <div class="grid gap-1">
                                        <Label>Date</Label>
                                        <Input v-model="paidAt" type="date" />
                                    </div>
                                    <div class="grid gap-1">
                                        <Label>Note</Label>
                                        <Input
                                            v-model="notes"
                                            placeholder="Optional note"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Attending agent -->
                        <div
                            class="flex items-center justify-between border-t border-outline-variant pt-3"
                        >
                            <div class="flex items-center gap-2.5">
                                <span
                                    class="flex size-9 items-center justify-center rounded-lg bg-primary-fixed/50 text-primary"
                                >
                                    <ShieldCheck class="size-5" />
                                </span>
                                <div>
                                    <p
                                        class="font-label-caption text-label-caption text-on-surface-variant uppercase"
                                    >
                                        Agent
                                    </p>
                                    <p
                                        class="font-body-md text-body-md font-semibold text-on-surface"
                                    >
                                        {{ user?.name ?? 'Desk Staff' }}
                                        <span
                                            class="ml-1 font-label-tag text-label-tag text-on-surface-variant"
                                        >
                                            {{ staffCode(user?.id) }}
                                        </span>
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Right column -->
                <div class="space-y-5 lg:sticky lg:top-20 lg:col-span-5">
                    <div
                        class="space-y-5 rounded-xl border border-tertiary-fixed-dim bg-surface-container-lowest p-5 shadow-[0_4px_14px_-3px_rgba(217,119,6,0.12)]"
                    >
                        <div
                            class="flex items-center justify-between border-b border-outline-variant pb-3"
                        >
                            <div>
                                <p
                                    class="font-label-caption text-label-caption text-on-surface-variant uppercase"
                                >
                                    Tag Preview
                                </p>
                            </div>
                            <span
                                class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-label-tag text-label-tag"
                                :class="
                                    meetsFloor
                                        ? 'bg-primary-fixed text-on-primary-fixed-variant'
                                        : 'bg-surface-container-low text-on-surface-variant'
                                "
                            >
                                <span
                                    class="size-1.5 rounded-full"
                                    :class="
                                        meetsFloor
                                            ? 'bg-primary-container'
                                            : 'bg-outline'
                                    "
                                />
                                {{ meetsFloor ? 'Ready' : 'Locked' }}
                            </span>
                        </div>

                        <div
                            class="flex items-center justify-between gap-4 rounded-xl border border-outline-variant bg-surface-container-low p-4"
                        >
                            <div class="space-y-1.5">
                                <p
                                    class="font-label-caption text-label-caption text-on-surface-variant uppercase"
                                >
                                    Tag Number
                                </p>
                                <p
                                    class="font-headline-lg font-label-tag text-headline-lg tracking-tight"
                                    :class="
                                        meetsFloor
                                            ? 'text-primary'
                                            : 'text-on-surface-variant'
                                    "
                                >
                                    {{ previewSequence }}
                                </p>
                                <p
                                    class="font-body-sm text-body-sm text-on-surface-variant"
                                >
                                    {{ booking.package.name }} ·
                                    {{ booking.travellers_count }} Travellers
                                </p>
                            </div>
                            <div
                                class="flex size-20 shrink-0 flex-col items-center justify-center rounded-lg border border-outline-variant bg-surface-container-lowest p-1.5"
                            >
                                <QrCodeSvg
                                    v-if="meetsFloor"
                                    :value="
                                        tagQrPayload({
                                            tag_number: previewSequence,
                                            client: booking.client,
                                            package: booking.package,
                                            departure_date:
                                                booking.departure_date,
                                            travellers_count:
                                                booking.travellers_count,
                                        })
                                    "
                                    :size="56"
                                />
                                <Lock v-else class="size-7 text-outline" />
                                <span
                                    class="font-label-caption text-label-caption text-on-surface-variant"
                                >
                                    AUTH-KEY
                                </span>
                            </div>
                        </div>

                        <div
                            class="flex items-center justify-between rounded-lg border border-outline-variant bg-surface-container-lowest p-4"
                        >
                            <div>
                                <p
                                    class="font-label-caption text-label-caption text-on-surface-variant uppercase"
                                >
                                    Balance after
                                </p>
                                <p
                                    class="mt-0.5 font-body-sm text-body-sm text-on-surface-variant"
                                >
                                    Before visa
                                </p>
                            </div>
                            <p
                                class="font-headline-md font-label-numeric text-headline-md text-on-surface"
                            >
                                {{ formatNaira(projectedBalance) }}
                            </p>
                        </div>

                        <button
                            type="button"
                            class="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-primary-container font-headline-sm text-headline-sm text-on-primary transition-all duration-150 hover:bg-primary active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                            :disabled="
                                !meetsFloor ||
                                exceedsBalance ||
                                submitting ||
                                verifying
                            "
                            @click="submit"
                        >
                            <BadgeCheck class="size-5" />
                            <template v-if="channelMode === 'nabroll'">
                                {{
                                    verifying
                                        ? 'Verifying NABRoll…'
                                        : submitting
                                          ? 'Starting checkout…'
                                          : pendingRef
                                            ? 'Verify & Issue'
                                            : isDeposit
                                              ? 'Pay & Issue Tag'
                                              : 'Pay via NABRoll'
                                }}
                            </template>
                            <template v-else>
                                {{
                                    submitting
                                        ? 'Posting…'
                                        : isDeposit
                                          ? 'Confirm & Issue Tag'
                                          : 'Post Payment'
                                }}
                            </template>
                        </button>

                        <Link
                            :href="`/clients/${booking.client.id}`"
                            class="block text-center font-body-sm text-body-sm font-semibold text-primary hover:underline"
                        >
                            Back to record →
                        </Link>
                    </div>
                </div>
            </div>
        </template>

        <!-- Success dialog -->
        <Dialog
            :open="Boolean(success)"
            @update:open="(val) => !val && (success = null)"
        >
            <DialogContent v-if="success" class="max-w-md">
                <DialogHeader>
                    <DialogTitle>
                        {{
                            success.tagIssued
                                ? 'Official Tag Generated'
                                : 'Payment Posted'
                        }}
                    </DialogTitle>
                    <DialogDescription>
                        {{
                            success.tagIssued
                                ? 'The manifest sequence is now live and audit stamped.'
                                : 'The tranche has been stamped in the client ledger.'
                        }}
                    </DialogDescription>
                </DialogHeader>

                <div class="space-y-4 py-2">
                    <div class="flex items-center gap-3">
                        <div
                            class="flex size-12 items-center justify-center rounded-xl bg-primary-fixed text-primary"
                        >
                            <BadgeCheck class="size-6" />
                        </div>
                        <div>
                            <p
                                class="font-headline-md font-label-numeric text-headline-md"
                            >
                                {{ formatNaira(success.amount) }}
                            </p>
                            <p
                                class="font-body-sm text-body-sm text-on-surface-variant"
                            >
                                {{
                                    channelMode === 'nabroll'
                                        ? 'NABRoll Checkout'
                                        : methodLabel(method)
                                }}
                                ·
                                {{ success.receiptNumber ?? 'Receipt issued' }}
                            </p>
                        </div>
                    </div>

                    <TagCard
                        v-if="success.tagNumber"
                        :tag-number="success.tagNumber"
                        :qr-payload="success.qrPayload"
                        :balance="success.balance"
                        :issued-at="new Date().toISOString()"
                    />

                    <div
                        class="flex justify-between rounded-lg border border-outline-variant bg-surface-container-low p-3 font-body-sm text-body-sm"
                    >
                        <span class="text-on-surface-variant"
                            >Remaining balance</span
                        >
                        <span class="font-label-numeric text-label-numeric">
                            {{ formatNaira(success.balance) }}
                        </span>
                    </div>
                </div>

                <DialogFooter class="flex-col gap-2 sm:flex-row">
                    <Button
                        variant="outline"
                        @click="
                            router.visit(`/clients/${booking?.client.id ?? ''}`)
                        "
                    >
                        Record
                    </Button>
                    <Button
                        class="bg-primary-container text-on-primary hover:bg-primary"
                        @click="
                            router.visit(
                                `/bookings/${bookingId}/receipt/${success.receiptId}`,
                            )
                        "
                    >
                        <Receipt class="mr-1.5 size-4" />
                        Receipt
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    </div>
</template>
