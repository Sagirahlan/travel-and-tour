<script setup lang="ts">
import { Head, Link } from '@inertiajs/vue3';
import {
    ArrowUpRight,
    BadgeCheck,
    Copy,
    MessageCircle,
    Printer,
    ShieldCheck,
} from '@lucide/vue';
import { computed, onMounted, ref } from 'vue';
import { toast } from 'vue-sonner';
import QrCodeSvg from '@/components/steadfasttech/QrCodeSvg.vue';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import {
    formatDateTime,
    formatNaira,
    methodLabel,
    paymentTypeLabel,
    percent,
    staffCode,
} from '@/lib/format';
import type { ReceiptData } from '@/types/steadfasttech';

const props = defineProps<{
    bookingId: number;
    paymentId: number;
}>();

defineOptions({
    layout: {
        breadcrumbs: [
            { title: 'Dashboard', href: '/dashboard' },
            { title: 'Bookings', href: '/bookings' },
            { title: 'Official Receipt', href: '#' },
        ],
    },
});

const loading = ref(true);
const error = ref<string | null>(null);
const receipt = ref<ReceiptData | null>(null);

const isRefund = computed(() => receipt.value?.payment.type === 'refund');
const progress = computed(() =>
    receipt.value
        ? percent(
              receipt.value.summary.amount_paid,
              receipt.value.summary.total_amount,
          )
        : 0,
);

async function loadReceipt() {
    loading.value = true;
    error.value = null;
    try {
        receipt.value = await api.payments.receipt(props.paymentId);
    } catch (err) {
        error.value =
            err instanceof Error ? err.message : 'Receipt not found.';
    } finally {
        loading.value = false;
    }
}

onMounted(() => {
    void loadReceipt();
});

function printReceipt() {
    window.print();
}

async function copySummary() {
    if (!receipt.value) {
        return;
    }
    try {
        await navigator.clipboard.writeText(receipt.value.share_text);
        toast.success('Receipt summary copied.');
    } catch {
        toast.error('Clipboard copy failed.');
    }
}
</script>

<template>
    <Head
        :title="
            receipt
                ? `Receipt ${receipt.receipt_number}`
                : 'Official Receipt'
        "
    />

    <div class="mx-auto flex w-full max-w-2xl flex-col gap-5 p-4 md:p-6">
        <div
            v-if="error"
            class="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800"
        >
            <p class="font-semibold">{{ error }}</p>
            <Button class="mt-3" size="sm" variant="outline" @click="loadReceipt">
                Try again
            </Button>
        </div>

        <template v-else-if="loading || !receipt">
            <Skeleton class="h-96 w-full rounded-2xl" />
        </template>

        <template v-else>
            <Card class="overflow-hidden shadow-lg print:border print:shadow-none">
                <div class="bg-[#0D1B2A] p-6 text-white">
                    <div class="flex items-start justify-between gap-4">
                        <div>
                            <p
                                class="text-[11px] font-semibold tracking-widest text-white/60 uppercase"
                            >
                                {{ receipt.company.name }}
                            </p>
                            <h1 class="mt-1 font-mono text-2xl font-bold">
                                {{ receipt.receipt_number }}
                            </h1>
                            <p class="text-xs text-white/65">
                                {{ formatDateTime(receipt.issued_at) }}
                            </p>
                        </div>
                        <span
                            class="inline-flex items-center gap-1 rounded-full bg-[#C9A227] px-3 py-1 text-xs font-bold text-[#0D1B2A]"
                        >
                            <BadgeCheck class="size-3.5" />
                            Verified
                        </span>
                    </div>

                    <div
                        class="mt-5 flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/10 p-4"
                    >
                        <div>
                            <p class="text-xs text-white/70">
                                {{ paymentTypeLabel(receipt.payment.type) }} ·
                                {{ methodLabel(receipt.payment.method) }}
                            </p>
                            <p
                                class="mt-1 text-3xl font-bold"
                                :class="
                                    isRefund
                                        ? 'text-rose-300'
                                        : 'text-[#C9A227]'
                                "
                            >
                                {{ isRefund ? '−' : ''
                                }}{{ formatNaira(receipt.payment.amount) }}
                            </p>
                        </div>
                        <QrCodeSvg :value="receipt.qr_payload" :size="76" />
                    </div>
                </div>

                <CardContent class="space-y-4 p-6 text-sm">
                    <div class="divide-y">
                        <div class="flex justify-between py-2">
                            <span class="text-muted-foreground">Traveller</span>
                            <span class="font-semibold">
                                {{ receipt.client.name }}
                            </span>
                        </div>
                        <div class="flex justify-between py-2">
                            <span class="text-muted-foreground">Phone</span>
                            <span class="font-semibold">
                                {{ receipt.client.phone }}
                            </span>
                        </div>
                        <div class="flex justify-between py-2">
                            <span class="text-muted-foreground">Package</span>
                            <span class="font-semibold">
                                {{ receipt.booking.package }} ·
                                {{ receipt.booking.travellers_count }}
                                traveller(s)
                            </span>
                        </div>
                        <div class="flex justify-between py-2">
                            <span class="text-muted-foreground">
                                Booking reference
                            </span>
                            <span class="font-mono font-semibold">
                                {{ receipt.booking.reference }}
                            </span>
                        </div>
                        <div class="flex justify-between py-2">
                            <span class="text-muted-foreground">
                                Manifest tag
                            </span>
                            <span
                                class="font-mono font-bold"
                                :class="
                                    receipt.booking.tag_number
                                        ? 'text-emerald-700'
                                        : 'text-muted-foreground'
                                "
                            >
                                {{
                                    receipt.booking.tag_number ??
                                    'Pending deposit floor'
                                }}
                            </span>
                        </div>
                        <div class="flex justify-between py-2">
                            <span class="text-muted-foreground">
                                Settlement reference
                            </span>
                            <span class="font-mono font-semibold">
                                {{ receipt.payment.reference ?? '—' }}
                            </span>
                        </div>
                        <div class="flex justify-between py-2">
                            <span class="text-muted-foreground">Posted by</span>
                            <span class="font-semibold">
                                {{
                                    receipt.staff
                                        ? `${receipt.staff.name} (${staffCode(receipt.staff.id)})`
                                        : 'Desk staff'
                                }}
                            </span>
                        </div>
                    </div>

                    <div class="space-y-2 border-t pt-4">
                        <div class="flex justify-between">
                            <span class="text-muted-foreground">Contracted</span>
                            <span class="font-semibold">
                                {{ formatNaira(receipt.summary.total_amount) }}
                            </span>
                        </div>
                        <div class="flex justify-between">
                            <span class="text-muted-foreground">
                                Total settled
                            </span>
                            <span class="font-bold text-emerald-700">
                                {{ formatNaira(receipt.summary.amount_paid) }}
                            </span>
                        </div>
                        <div class="flex justify-between">
                            <span class="text-muted-foreground">
                                Remaining balance
                            </span>
                            <span
                                class="font-bold"
                                :class="
                                    receipt.summary.balance > 0
                                        ? 'text-rose-600'
                                        : 'text-emerald-700'
                                "
                            >
                                {{ formatNaira(receipt.summary.balance) }}
                            </span>
                        </div>
                        <div
                            class="h-2 w-full overflow-hidden rounded-full bg-muted"
                        >
                            <div
                                class="h-full rounded-full bg-emerald-600"
                                :style="{ width: `${progress}%` }"
                            />
                        </div>
                    </div>

                    <div
                        class="flex items-center gap-2 rounded-xl bg-muted/40 p-3 text-xs text-muted-foreground"
                    >
                        <ShieldCheck class="size-4 shrink-0 text-emerald-600" />
                        <span>
                            {{ receipt.company.address }} ·
                            {{ receipt.company.phone }}
                        </span>
                    </div>
                </CardContent>
            </Card>

            <div class="space-y-2 print:hidden">
                <a
                    :href="receipt.whatsapp_url"
                    target="_blank"
                    rel="noopener"
                    class="block"
                >
                    <Button class="w-full bg-[#0E6B5C] text-white hover:bg-[#0A4C42]">
                        <MessageCircle class="mr-2 size-4" />
                        Send receipt on WhatsApp
                    </Button>
                </a>
                <div class="grid grid-cols-2 gap-2">
                    <Button variant="outline" @click="printReceipt">
                        <Printer class="mr-2 size-4" />
                        Print receipt
                    </Button>
                    <Button variant="outline" @click="copySummary">
                        <Copy class="mr-2 size-4" />
                        Copy summary
                    </Button>
                </div>
                <div class="grid grid-cols-2 gap-2">
                    <Link :href="`/clients/${receipt.client.id}`">
                        <Button variant="ghost" class="w-full">
                            Client record
                            <ArrowUpRight class="ml-1.5 size-4" />
                        </Button>
                    </Link>
                    <Link :href="`/bookings/${bookingId}`">
                        <Button variant="ghost" class="w-full">
                            Full booking
                            <ArrowUpRight class="ml-1.5 size-4" />
                        </Button>
                    </Link>
                </div>
            </div>
        </template>
    </div>
</template>
