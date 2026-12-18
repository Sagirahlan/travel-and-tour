<script setup lang="ts">
import { Head, Link, router } from '@inertiajs/vue3';
import {
    BadgeCheck,
    CalendarDays,
    CreditCard,
    Edit3,
    FileText,
    Mail,
    MapPin,
    MessageCircle,
    Phone,
    Plane,
    Plus,
    ShieldCheck,
    Trash2,
    Upload,
    UserCheck,
    Users,
    Wallet,
} from '@lucide/vue';
import { computed, onMounted, ref, watch } from 'vue';
import { toast } from 'vue-sonner';
import StatusBadge from '@/components/steadfasttech/StatusBadge.vue';
import QrCodeSvg from '@/components/steadfasttech/QrCodeSvg.vue';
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
    documentTypeLabel,
    fileSize,
    formatDate,
    formatNaira,
    methodLabel,
    percent,
    phoneHref,
    staffCode,
    tagQrPayload,
    titleCase,
    whatsappUrl,
} from '@/lib/format';
import type { Booking, Client, ClientPayload } from '@/types/steadfasttech';

const props = defineProps<{
    clientId: number;
}>();

defineOptions({
    layout: {
        breadcrumbs: [
            { title: 'Dashboard', href: '/dashboard' },
            { title: 'Client Directory', href: '/clients' },
            { title: 'Client Record', href: '#' },
        ],
    },
});

const { isManager, canEdit } = useRole();

const loading = ref(true);
const error = ref<string | null>(null);
const client = ref<Client | null>(null);
const selectedBookingId = ref<number | null>(null);
const activeBookingDetail = ref<Booking | null>(null);
const loadingBooking = ref(false);

const sendingReminder = ref(false);
const editOpen = ref(false);
const savingEdit = ref(false);
const editError = ref<string | null>(null);
const editForm = ref({
    name: '',
    phone: '',
    email: '',
    address: '',
    next_of_kin_name: '',
    next_of_kin_phone: '',
    next_of_kin_relationship: '',
    next_of_kin_address: '',
    notes: '',
});

const uploadOpen = ref(false);
const uploadType = ref<'passport' | 'photo' | 'other'>('passport');
const uploadFile = ref<File | null>(null);
const uploading = ref(false);
const deleting = ref(false);

const bookings = computed<Booking[]>(() => {
    if (!client.value) {
        return [];
    }
    if (client.value.bookings?.length) {
        return client.value.bookings;
    }
    return client.value.latest_booking ? [client.value.latest_booking] : [];
});

const activeBookingSummary = computed(
    () =>
        bookings.value.find((b) => b.id === selectedBookingId.value) ??
        bookings.value[0] ??
        null,
);

const activeBooking = computed(
    () => activeBookingDetail.value ?? activeBookingSummary.value,
);

const payments = computed(() => activeBookingDetail.value?.payments ?? []);
const documents = computed(() => client.value?.documents ?? []);

const progressPct = computed(() =>
    activeBooking.value
        ? (activeBooking.value.progress_percent ??
          percent(
              activeBooking.value.amount_paid,
              activeBooking.value.total_amount,
          ))
        : 0,
);

const canPayActive = computed(
    () =>
        Boolean(activeBooking.value) &&
        activeBooking.value!.balance > 0 &&
        !['cancelled', 'refunded'].includes(activeBooking.value!.status),
);

async function fetchBookingDetail(id: number) {
    loadingBooking.value = true;
    try {
        activeBookingDetail.value = await api.bookings.get(id);
    } finally {
        loadingBooking.value = false;
    }
}

async function loadClient() {
    loading.value = true;
    error.value = null;
    try {
        const data = await api.clients.get(props.clientId);
        client.value = data;
        const firstId =
            data.bookings?.[0]?.id ?? data.latest_booking?.id ?? null;
        if (firstId) {
            selectedBookingId.value = firstId;
            await fetchBookingDetail(firstId);
        }
    } catch (err) {
        error.value =
            err instanceof Error ? err.message : 'Client record not found.';
    } finally {
        loading.value = false;
    }
}

watch(selectedBookingId, (nextId, prevId) => {
    if (nextId && prevId && nextId !== prevId) {
        void fetchBookingDetail(nextId);
    }
});

onMounted(() => {
    void loadClient();
});

function openEdit() {
    if (!client.value) {
        return;
    }
    editForm.value = {
        name: client.value.name,
        phone: client.value.phone,
        email: client.value.email ?? '',
        address: client.value.address ?? '',
        next_of_kin_name: client.value.next_of_kin.name,
        next_of_kin_phone: client.value.next_of_kin.phone,
        next_of_kin_relationship: client.value.next_of_kin.relationship ?? '',
        next_of_kin_address: client.value.next_of_kin.address ?? '',
        notes: client.value.notes ?? '',
    };
    editError.value = null;
    editOpen.value = true;
}

async function submitEdit() {
    if (!client.value) {
        return;
    }
    savingEdit.value = true;
    editError.value = null;
    try {
        const payload: Partial<ClientPayload> = {
            name: editForm.value.name.trim(),
            phone: editForm.value.phone.trim(),
            email: editForm.value.email.trim() || null,
            address: editForm.value.address.trim() || null,
            next_of_kin_name: editForm.value.next_of_kin_name.trim(),
            next_of_kin_phone: editForm.value.next_of_kin_phone.trim(),
            next_of_kin_relationship:
                editForm.value.next_of_kin_relationship.trim() || null,
            next_of_kin_address:
                editForm.value.next_of_kin_address.trim() || null,
            notes: editForm.value.notes.trim() || null,
        };
        await api.clients.update(client.value.id, payload);
        editOpen.value = false;
        toast.success('Client record updated.');
        await loadClient();
    } catch (err) {
        const apiErr = err as ApiError;
        editError.value =
            apiErr.firstError?.() ?? apiErr.message ?? 'Update failed.';
    } finally {
        savingEdit.value = false;
    }
}

async function handleWhatsAppReminder() {
    if (!client.value) {
        return;
    }
    if (!activeBooking.value) {
        window.open(
            whatsappUrl(
                client.value.phone,
                `Hello ${client.value.name}, kindly contact the Steadfast Tech desk regarding your travel booking.`,
            ),
            '_blank',
        );
        return;
    }

    sendingReminder.value = true;
    try {
        const reminder = await api.bookings.createReminder(
            activeBooking.value.id,
            { channel: 'whatsapp' },
        );
        toast.success('WhatsApp reminder logged.');
        if (reminder.share_url) {
            window.open(reminder.share_url, '_blank');
        }
    } catch (err) {
        toast.error(
            err instanceof Error ? err.message : 'Could not queue reminder.',
        );
    } finally {
        sendingReminder.value = false;
    }
}

function onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    uploadFile.value = input.files?.[0] ?? null;
}

async function submitUpload() {
    if (!client.value || !uploadFile.value) {
        return;
    }
    uploading.value = true;
    try {
        await api.documents.upload(
            client.value.id,
            uploadFile.value,
            uploadType.value,
            activeBooking.value?.id,
        );
        uploadOpen.value = false;
        uploadFile.value = null;
        toast.success('KYC document uploaded.');
        await loadClient();
    } catch (err) {
        const apiErr = err as ApiError;
        toast.error(
            apiErr.firstError?.() ?? apiErr.message ?? 'Upload failed.',
        );
    } finally {
        uploading.value = false;
    }
}

async function deleteDocument(docId: number) {
    if (!window.confirm('Delete this document permanently?')) {
        return;
    }
    try {
        await api.documents.remove(docId);
        toast.success('Document deleted.');
        await loadClient();
    } catch (err) {
        toast.error(
            err instanceof Error ? err.message : 'Could not remove document.',
        );
    }
}

async function deleteClient() {
    if (!client.value) {
        return;
    }
    if (
        !window.confirm(
            `Remove ${client.value.name} from the client directory? This action is audit logged.`,
        )
    ) {
        return;
    }
    deleting.value = true;
    try {
        await api.clients.remove(client.value.id);
        toast.success('Client removed from directory.');
        router.visit('/clients');
    } catch (err) {
        toast.error(
            err instanceof Error ? err.message : 'Could not delete client.',
        );
    } finally {
        deleting.value = false;
    }
}
</script>

<template>
    <Head :title="client ? `${client.name} · Record` : 'Client Record'" />

    <div
        class="mx-auto flex w-full max-w-[1440px] flex-col gap-space-xl p-4 md:p-6"
    >
        <!-- Error -->
        <div
            v-if="error"
            class="border-error/30 rounded-xl border bg-error-container/40 p-5 font-body-sm text-body-sm text-on-error-container"
        >
            <p class="font-headline-sm text-headline-sm">{{ error }}</p>
            <Button
                class="mt-3"
                size="sm"
                variant="outline"
                @click="loadClient"
            >
                Try again
            </Button>
        </div>

        <!-- Loading -->
        <template v-else-if="loading || !client">
            <Skeleton class="h-36 w-full rounded-xl" />
            <Skeleton class="h-64 w-full rounded-xl" />
        </template>

        <template v-else>
            <!-- Context bar -->
            <div class="flex flex-wrap items-center justify-between gap-2">
                <div
                    class="flex items-center gap-2 font-body-sm text-body-sm text-on-surface-variant"
                >
                    <Link href="/clients" class="hover:text-on-surface"
                        >Directory</Link
                    >
                    <span class="text-outline-variant">›</span>
                    <span class="font-medium text-on-surface"
                        >Client Record</span
                    >
                </div>
                <span
                    class="font-label-tag text-label-tag text-on-surface-variant"
                >
                    LEDGER SYNC: LIVE · DESK {{ staffCode(client.staff?.id) }}
                </span>
            </div>

            <!-- Record header -->
            <section
                class="rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-[0_4px_14px_-3px_rgba(217,119,6,0.12)]"
            >
                <div
                    class="flex flex-wrap items-start justify-between gap-4 border-b border-outline-variant pb-4"
                >
                    <div class="flex items-center gap-4">
                        <div
                            class="flex size-12 shrink-0 items-center justify-center rounded-lg border border-tertiary-fixed-dim bg-tertiary-fixed"
                        >
                            <BadgeCheck class="size-6 text-tertiary" />
                        </div>
                        <div>
                            <div class="flex flex-wrap items-center gap-2.5">
                                <h1
                                    class="font-headline-lg text-headline-lg text-on-surface"
                                >
                                    {{ client.name }}
                                </h1>
                                <span
                                    v-if="client.nin"
                                    class="inline-flex items-center gap-1 rounded bg-tertiary-fixed px-2 py-0.5 font-label-caption text-label-caption text-on-tertiary-fixed"
                                >
                                    <span
                                        class="size-1.5 rounded-full bg-tertiary-container"
                                    />
                                    NIN
                                </span>
                                <span
                                    v-if="activeBooking?.tag_number"
                                    class="rounded border border-outline-variant bg-surface-container-low px-2 py-0.5 font-label-tag text-label-tag text-on-surface"
                                >
                                    {{ activeBooking.tag_number }}
                                </span>
                                <StatusBadge
                                    v-if="activeBooking"
                                    :status="activeBooking.status"
                                    size="sm"
                                />
                            </div>
                            <p
                                class="mt-1 font-body-md text-body-md text-on-surface-variant"
                            >
                                <template v-if="activeBooking">
                                    {{ activeBooking.package.name }} ·
                                    {{ activeBooking.travellers_count }} Pax ·
                                    {{ activeBooking.reference }}
                                </template>
                                <template v-else>
                                    {{ client.id_type }} {{ client.id_number }}
                                    · No active booking
                                </template>
                            </p>
                        </div>
                    </div>

                    <div
                        class="flex items-center gap-3 rounded-lg border border-outline-variant bg-surface-container-low px-4 py-2.5"
                    >
                        <Plane class="size-5 text-primary" />
                        <div>
                            <p
                                class="font-label-caption text-label-caption text-on-surface-variant uppercase"
                            >
                                Departure
                            </p>
                            <p
                                class="font-label-numeric text-label-numeric text-on-surface"
                            >
                                {{
                                    activeBooking?.airline
                                        ? `${activeBooking.airline.iata_code} · `
                                        : ''
                                }}{{
                                    activeBooking?.departure_date
                                        ? formatDate(
                                              activeBooking.departure_date,
                                              'medium',
                                          )
                                        : 'Pending'
                                }}
                            </p>
                        </div>
                    </div>

                    <div
                        v-if="activeBooking?.qr_payload"
                        class="flex items-center gap-2.5 rounded-lg border border-outline-variant bg-surface-container-low px-3 py-2"
                    >
                        <QrCodeSvg
                            :value="activeBooking.qr_payload"
                            :size="52"
                        />
                        <div>
                            <p
                                class="font-label-caption text-label-caption text-on-surface-variant uppercase"
                            >
                                Booking QR
                            </p>
                            <p
                                class="font-label-tag text-label-tag text-on-surface"
                            >
                                Scan to open
                            </p>
                        </div>
                    </div>
                </div>

                <div class="grid grid-cols-2 gap-4 pt-4 lg:grid-cols-4">
                    <div class="flex flex-col gap-0.5">
                        <span
                            class="font-label-caption text-label-caption text-on-surface-variant uppercase"
                            >Phone</span
                        >
                        <a
                            :href="phoneHref(client.phone)"
                            class="font-label-numeric text-label-numeric text-on-surface hover:text-primary"
                            >{{ client.phone }}</a
                        >
                    </div>
                    <div class="flex flex-col gap-0.5">
                        <span
                            class="font-label-caption text-label-caption text-on-surface-variant uppercase"
                            >Next of kin</span
                        >
                        <span
                            class="font-body-md text-body-md font-medium text-on-surface"
                        >
                            {{ client.next_of_kin.name }}
                            <template v-if="client.next_of_kin.relationship">
                                ({{ client.next_of_kin.relationship }})
                            </template>
                        </span>
                    </div>
                    <div class="flex flex-col gap-0.5">
                        <span
                            class="font-label-caption text-label-caption text-on-surface-variant uppercase"
                            >Agent</span
                        >
                        <span
                            class="font-body-md text-body-md font-medium text-on-surface"
                        >
                            {{
                                (activeBooking?.staff ?? client.staff)?.name ??
                                'Unassigned'
                            }}
                        </span>
                    </div>
                    <div class="flex flex-col gap-0.5">
                        <span
                            class="font-label-caption text-label-caption text-on-surface-variant uppercase"
                            >Status</span
                        >
                        <span
                            class="inline-flex w-fit items-center gap-1.5 rounded px-2 py-0.5 font-label-tag text-label-tag"
                            :class="
                                activeBooking && activeBooking.balance <= 0
                                    ? 'bg-primary-fixed text-on-primary-fixed-variant'
                                    : 'bg-tertiary-fixed text-on-tertiary-fixed-variant'
                            "
                        >
                            <span
                                class="size-1.5 rounded-full"
                                :class="
                                    activeBooking && activeBooking.balance <= 0
                                        ? 'bg-primary-container'
                                        : 'bg-on-tertiary-container'
                                "
                            />
                            {{
                                activeBooking
                                    ? activeBooking.balance <= 0
                                        ? 'Paid'
                                        : `Partial ${progressPct}%`
                                    : 'No booking'
                            }}
                        </span>
                    </div>
                </div>
            </section>

            <!-- Booking switcher -->
            <div v-if="bookings.length > 1" class="flex flex-wrap gap-2">
                <button
                    v-for="b in bookings"
                    :key="b.id"
                    type="button"
                    class="rounded-full border px-3 py-1 font-label-tag text-label-tag transition"
                    :class="
                        b.id === activeBooking?.id
                            ? 'border-primary-container bg-primary-container text-on-primary'
                            : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low'
                    "
                    @click="selectedBookingId = b.id"
                >
                    {{ b.package.code }} · {{ b.tag_number ?? b.reference }}
                </button>
            </div>

            <div
                v-if="activeBooking"
                class="grid grid-cols-1 items-start gap-6 lg:grid-cols-12"
            >
                <!-- Installment ledger -->
                <section
                    class="flex flex-col gap-5 rounded-xl border border-outline-variant bg-surface-container-lowest p-5 lg:col-span-5"
                >
                    <div
                        class="flex items-center justify-between border-b border-outline-variant pb-3"
                    >
                        <h2
                            class="font-headline-md text-headline-md text-on-surface"
                        >
                            Ledger
                        </h2>
                        <span
                            class="font-label-tag text-label-tag text-on-surface-variant"
                            >₦</span
                        >
                    </div>

                    <div class="flex flex-col gap-3">
                        <div
                            class="flex items-center justify-between rounded-lg border border-outline-variant bg-surface p-3"
                        >
                            <span
                                class="font-body-md text-body-md text-on-surface-variant"
                                >Total</span
                            >
                            <span
                                class="font-label-numeric text-label-numeric text-on-surface"
                            >
                                {{ formatNaira(activeBooking.total_amount) }}
                            </span>
                        </div>
                        <div
                            class="flex items-center justify-between rounded-lg border border-primary-fixed-dim bg-primary-fixed/30 p-3"
                        >
                            <div>
                                <p
                                    class="font-body-md text-body-md font-medium text-on-primary-fixed-variant"
                                >
                                    Settled
                                </p>
                                <p
                                    class="font-body-sm text-body-sm text-on-surface-variant"
                                >
                                    {{
                                        payments.filter(
                                            (p) => p.type !== 'refund',
                                        ).length
                                    }}
                                    tranches
                                </p>
                            </div>
                            <span
                                class="font-label-numeric text-label-numeric font-bold text-primary"
                            >
                                {{ formatNaira(activeBooking.amount_paid) }}
                            </span>
                        </div>
                        <div
                            class="flex items-center justify-between rounded-lg border border-tertiary-fixed-dim bg-tertiary-fixed/40 p-3"
                        >
                            <div>
                                <p
                                    class="font-body-md text-body-md font-medium text-on-tertiary-fixed-variant"
                                >
                                    Balance
                                </p>
                                <p
                                    class="font-body-sm text-body-sm text-on-tertiary-fixed-variant"
                                >
                                    {{
                                        activeBooking.balance > 0
                                            ? 'Due before visa'
                                            : 'Settled'
                                    }}
                                </p>
                            </div>
                            <span
                                class="font-label-numeric text-label-numeric font-bold text-tertiary"
                            >
                                {{ formatNaira(activeBooking.balance) }}
                            </span>
                        </div>
                    </div>

                    <!-- Milestones -->
                    <div class="flex flex-col gap-2.5 pt-1">
                        <div class="flex items-center justify-between">
                            <span
                                class="font-label-caption text-label-caption text-on-surface-variant"
                                >PROGRESS</span
                            >
                            <span
                                class="font-label-numeric text-label-numeric text-primary"
                            >
                                {{ progressPct }}% Cleared
                            </span>
                        </div>
                        <div
                            class="relative h-3 w-full overflow-hidden rounded-full border border-outline-variant bg-surface-container"
                        >
                            <div
                                class="h-full rounded-full bg-primary-container transition-all duration-300"
                                :style="{ width: `${progressPct}%` }"
                            />
                        </div>
                        <div class="grid grid-cols-3 gap-2 pt-1">
                            <div class="flex flex-col">
                                <span
                                    class="font-label-tag text-label-tag font-semibold"
                                    :class="
                                        activeBooking.deposit_paid
                                            ? 'text-primary'
                                            : 'text-on-surface-variant'
                                    "
                                >
                                    {{ activeBooking.deposit_percent }}% Deposit
                                </span>
                                <span
                                    class="font-body-sm text-body-sm text-on-surface-variant"
                                >
                                    {{
                                        activeBooking.deposit_paid
                                            ? 'Cleared'
                                            : `Floor ${formatNaira(activeBooking.minimum_deposit, { compact: true })}`
                                    }}
                                </span>
                            </div>
                            <div class="flex flex-col text-center">
                                <span
                                    class="font-label-tag text-label-tag font-semibold"
                                    :class="
                                        progressPct >= 50
                                            ? 'text-primary'
                                            : 'text-on-surface-variant'
                                    "
                                    >50% Visa Stage</span
                                >
                                <span
                                    class="font-body-sm text-body-sm text-on-surface-variant"
                                >
                                    {{
                                        progressPct >= 50
                                            ? 'Cleared'
                                            : titleCase(
                                                  activeBooking.visa_status,
                                              )
                                    }}
                                </span>
                            </div>
                            <div class="flex flex-col text-right">
                                <span
                                    class="font-label-tag text-label-tag font-semibold"
                                    :class="
                                        progressPct >= 100
                                            ? 'text-primary'
                                            : 'text-on-surface-variant'
                                    "
                                    >100% Final</span
                                >
                                <span
                                    class="font-body-sm text-body-sm text-on-surface-variant"
                                >
                                    {{
                                        progressPct >= 100
                                            ? 'Cleared'
                                            : 'Pending'
                                    }}
                                </span>
                            </div>
                        </div>
                    </div>

                    <!-- Actions -->
                    <div
                        class="flex flex-col gap-2.5 border-t border-outline-variant pt-3"
                    >
                        <Link
                            v-if="canPayActive"
                            :href="`/bookings/${activeBooking.id}/payment`"
                            class="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-primary-container font-headline-sm text-headline-sm text-on-primary transition-all duration-150 hover:bg-primary active:scale-[0.98]"
                        >
                            <Wallet class="size-5" />
                            {{
                                activeBooking.deposit_paid
                                    ? 'Record Payment'
                                    : 'Collect Deposit'
                            }}
                        </Link>
                        <div class="grid grid-cols-2 gap-2.5">
                            <button
                                type="button"
                                class="flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-outline-variant bg-surface-container-lowest font-body-md text-body-md font-medium text-on-surface transition-all hover:bg-surface-container-low active:scale-[0.98] disabled:opacity-50"
                                :disabled="sendingReminder"
                                @click="handleWhatsAppReminder"
                            >
                                <MessageCircle class="size-4 text-primary" />
                                WhatsApp
                            </button>
                            <Link
                                :href="`/bookings/${activeBooking.id}`"
                                class="flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-outline-variant bg-surface-container-lowest font-body-md text-body-md font-medium text-on-surface transition-all hover:bg-surface-container-low active:scale-[0.98]"
                            >
                                <FileText
                                    class="size-4 text-on-surface-variant"
                                />
                                Booking
                            </Link>
                        </div>
                        <div class="flex flex-wrap gap-2">
                            <a :href="phoneHref(client.phone)" class="flex-1">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    class="w-full"
                                >
                                    <Phone class="mr-1.5 size-3.5" />
                                    Call
                                </Button>
                            </a>
                            <Button
                                v-if="canEdit"
                                variant="outline"
                                size="sm"
                                class="flex-1"
                                @click="openEdit"
                            >
                                <Edit3 class="mr-1.5 size-3.5" />
                                Edit
                            </Button>
                        </div>
                    </div>

                    <!-- Tag card -->
                    <TagCard
                        :tag-number="activeBooking.tag_number"
                        :qr-payload="
                            activeBooking.tag_number
                                ? tagQrPayload(activeBooking)
                                : null
                        "
                        :issued-at="activeBooking.tag_issued_at"
                        :balance="activeBooking.balance"
                        :pending="!activeBooking.deposit_paid"
                    />
                </section>

                <!-- Payment tranches -->
                <section
                    class="flex flex-col gap-4 rounded-xl border border-outline-variant bg-surface-container-lowest p-5 lg:col-span-7"
                >
                    <div
                        class="flex items-center justify-between border-b border-outline-variant pb-3"
                    >
                        <div>
                            <h2
                                class="font-headline-md text-headline-md text-on-surface"
                            >
                                Payment History
                            </h2>
                        </div>
                        <span
                            class="rounded border border-outline-variant bg-surface-container-low px-2.5 py-1 font-label-tag text-label-tag text-on-surface"
                        >
                            {{ payments.length }}
                        </span>
                    </div>

                    <div v-if="loadingBooking" class="flex flex-col gap-3">
                        <Skeleton class="h-20 w-full rounded-lg" />
                        <Skeleton class="h-20 w-full rounded-lg" />
                    </div>

                    <div
                        v-else-if="payments.length === 0"
                        class="flex flex-col items-center gap-2 rounded-lg border border-dashed border-outline-variant p-8 text-center"
                    >
                        <CreditCard class="size-8 text-on-surface-variant" />
                        <p class="font-headline-sm text-headline-sm">
                            No payments yet
                        </p>
                    </div>

                    <div v-else class="flex flex-col gap-3">
                        <Link
                            v-for="(payment, idx) in payments"
                            :key="payment.id"
                            :href="`/bookings/${activeBooking.id}/receipt/${payment.id}`"
                            class="rounded-lg border border-outline-variant bg-surface-container-lowest p-4 transition-colors duration-150 hover:bg-surface-container-low/50"
                        >
                            <div
                                class="flex flex-wrap items-start justify-between gap-3"
                            >
                                <div class="flex items-start gap-3">
                                    <div
                                        class="flex size-9 shrink-0 items-center justify-center rounded-lg border"
                                        :class="
                                            payment.type === 'refund'
                                                ? 'border-error/30 bg-error-container/50'
                                                : 'border-primary-fixed-dim bg-primary-fixed/50'
                                        "
                                    >
                                        <BadgeCheck
                                            class="size-5"
                                            :class="
                                                payment.type === 'refund'
                                                    ? 'text-error'
                                                    : 'text-primary'
                                            "
                                        />
                                    </div>
                                    <div>
                                        <div class="flex items-center gap-2">
                                            <h3
                                                class="font-headline-sm text-headline-sm text-on-surface"
                                            >
                                                {{
                                                    payment.type === 'refund'
                                                        ? `Refund #${payments.length - idx}`
                                                        : payment.type ===
                                                            'deposit'
                                                          ? `Tranche #${payments.length - idx} (Deposit)`
                                                          : `Tranche #${payments.length - idx}`
                                                }}
                                            </h3>
                                            <span
                                                v-if="payment.reference"
                                                class="rounded border border-outline-variant bg-surface-container-low px-1.5 py-0.5 font-label-tag text-label-tag text-on-surface"
                                            >
                                                {{ payment.reference }}
                                            </span>
                                        </div>
                                        <p
                                            class="mt-0.5 font-body-md text-body-md text-on-surface-variant"
                                        >
                                            {{ methodLabel(payment.method) }}
                                            <template
                                                v-if="payment.receipt_number"
                                            >
                                                · {{ payment.receipt_number }}
                                            </template>
                                        </p>
                                        <div
                                            class="mt-2 flex flex-wrap items-center gap-3 font-body-sm text-body-sm text-on-surface-variant"
                                        >
                                            <span
                                                class="inline-flex items-center gap-1"
                                            >
                                                <CalendarDays
                                                    class="size-3.5"
                                                />
                                                {{
                                                    formatDate(
                                                        payment.paid_at,
                                                        'medium',
                                                    )
                                                }}
                                            </span>
                                            <span
                                                class="inline-flex items-center gap-1"
                                            >
                                                <UserCheck class="size-3.5" />
                                                {{
                                                    payment.staff
                                                        ? `${payment.staff.name} (${staffCode(payment.staff.id)})`
                                                        : 'Recorded at desk'
                                                }}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                                <div class="text-right">
                                    <p
                                        class="font-label-numeric text-[16px] text-on-surface"
                                    >
                                        {{ payment.type === 'refund' ? '−' : ''
                                        }}{{ formatNaira(payment.amount) }}
                                    </p>
                                    <span
                                        class="mt-1 inline-flex items-center gap-1.5 rounded px-2 py-0.5 font-label-tag text-label-tag"
                                        :class="
                                            payment.type === 'deposit' &&
                                            activeBooking.tag_number
                                                ? 'bg-tertiary-fixed text-on-tertiary-fixed-variant'
                                                : 'bg-primary-fixed/40 text-on-primary-fixed-variant'
                                        "
                                    >
                                        <span
                                            class="size-1.5 rounded-full"
                                            :class="
                                                payment.type === 'deposit' &&
                                                activeBooking.tag_number
                                                    ? 'bg-tertiary-container'
                                                    : 'bg-primary'
                                            "
                                        />
                                        {{
                                            payment.type === 'deposit' &&
                                            activeBooking.tag_number
                                                ? 'TAG ISSUED'
                                                : 'CONFIRMED'
                                        }}
                                    </span>
                                </div>
                            </div>
                        </Link>
                    </div>
                </section>
            </div>

            <!-- No booking -->
            <div
                v-else
                class="flex flex-col items-center gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-10 text-center"
            >
                <Plane class="size-9 text-on-surface-variant" />
                <p class="font-headline-sm text-headline-sm">
                    No travel booking yet
                </p>
                <p class="font-body-sm text-body-sm text-on-surface-variant">
                    Create a package booking for this client to calculate the
                    deposit floor.
                </p>
                <Link v-if="canEdit" href="/bookings/new">
                    <Button>Create booking</Button>
                </Link>
            </div>

            <!-- Details row -->
            <div class="grid gap-6 lg:grid-cols-12">
                <section
                    v-if="activeBooking"
                    class="space-y-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-5 lg:col-span-5"
                >
                    <div class="flex items-center justify-between">
                        <h2 class="font-headline-sm text-headline-sm">
                            Itinerary
                        </h2>
                        <Link
                            :href="`/bookings/${activeBooking.id}`"
                            class="font-body-sm text-body-sm font-semibold text-primary hover:underline"
                        >
                            Manage →
                        </Link>
                    </div>
                    <div class="space-y-2 font-body-sm text-body-sm">
                        <div class="flex justify-between">
                            <span class="text-on-surface-variant">Package</span>
                            <span class="font-semibold">{{
                                activeBooking.package.name
                            }}</span>
                        </div>
                        <div
                            v-if="activeBooking.airline"
                            class="flex justify-between"
                        >
                            <span class="text-on-surface-variant">Airline</span>
                            <span class="font-semibold">
                                {{ activeBooking.airline.name }} ({{
                                    activeBooking.airline.iata_code
                                }})
                            </span>
                        </div>
                        <div
                            v-if="activeBooking.hotel"
                            class="flex justify-between"
                        >
                            <span class="text-on-surface-variant">Hotel</span>
                            <span class="font-semibold">{{
                                activeBooking.hotel.name
                            }}</span>
                        </div>
                        <div class="flex justify-between">
                            <span class="text-on-surface-variant"
                                >Departure</span
                            >
                            <span class="font-semibold">
                                {{
                                    activeBooking.departure_date
                                        ? formatDate(
                                              activeBooking.departure_date,
                                              'long',
                                          )
                                        : 'Pending'
                                }}
                            </span>
                        </div>
                        <div class="flex items-center justify-between pt-1">
                            <span class="text-on-surface-variant"
                                >Visa / Flight / Hotel</span
                            >
                            <div class="flex gap-1">
                                <StatusBadge
                                    :status="activeBooking.visa_status"
                                    size="sm"
                                />
                                <StatusBadge
                                    :status="activeBooking.flight_status"
                                    size="sm"
                                />
                                <StatusBadge
                                    :status="activeBooking.hotel_status"
                                    size="sm"
                                />
                            </div>
                        </div>
                    </div>
                </section>

                <section
                    class="space-y-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-5 font-body-sm text-body-sm lg:col-span-4"
                >
                    <h2 class="font-headline-sm text-headline-sm">KYC</h2>
                    <div class="divide-y divide-outline-variant/60">
                        <div class="flex justify-between py-2">
                            <span
                                class="flex items-center gap-1.5 text-on-surface-variant"
                            >
                                <UserCheck class="size-3.5" /> Full name
                            </span>
                            <span class="font-semibold">{{ client.name }}</span>
                        </div>
                        <div class="flex justify-between py-2">
                            <span
                                class="flex items-center gap-1.5 text-on-surface-variant"
                            >
                                <ShieldCheck class="size-3.5" /> ID
                            </span>
                            <span
                                class="font-label-tag text-label-tag font-semibold"
                            >
                                {{ client.id_type }} · {{ client.id_number }}
                            </span>
                        </div>
                        <div
                            v-if="client.nin"
                            class="flex justify-between py-2"
                        >
                            <span class="text-on-surface-variant">NIN</span>
                            <span
                                class="font-label-tag text-label-tag font-semibold"
                                >{{ client.nin }}</span
                            >
                        </div>
                        <div class="flex justify-between py-2">
                            <span
                                class="flex items-center gap-1.5 text-on-surface-variant"
                            >
                                <Phone class="size-3.5" /> Phone
                            </span>
                            <span class="font-semibold">{{
                                client.phone
                            }}</span>
                        </div>
                        <div
                            v-if="client.email"
                            class="flex justify-between py-2"
                        >
                            <span
                                class="flex items-center gap-1.5 text-on-surface-variant"
                            >
                                <Mail class="size-3.5" /> Email
                            </span>
                            <span class="font-semibold">{{
                                client.email
                            }}</span>
                        </div>
                        <div
                            v-if="client.date_of_birth"
                            class="flex justify-between py-2"
                        >
                            <span
                                class="flex items-center gap-1.5 text-on-surface-variant"
                            >
                                <CalendarDays class="size-3.5" /> DOB
                            </span>
                            <span class="font-semibold">
                                {{ formatDate(client.date_of_birth, 'long') }}
                            </span>
                        </div>
                        <div
                            v-if="client.address"
                            class="flex justify-between gap-4 py-2"
                        >
                            <span
                                class="flex items-center gap-1.5 text-on-surface-variant"
                            >
                                <MapPin class="size-3.5" /> Address
                            </span>
                            <span class="text-right font-semibold">{{
                                client.address
                            }}</span>
                        </div>
                        <div class="flex justify-between py-2">
                            <span
                                class="flex items-center gap-1.5 text-on-surface-variant"
                            >
                                <Users class="size-3.5" /> Next of kin
                            </span>
                            <span class="font-semibold">
                                {{ client.next_of_kin.name }}
                                <template
                                    v-if="client.next_of_kin.relationship"
                                >
                                    ({{ client.next_of_kin.relationship }})
                                </template>
                            </span>
                        </div>
                        <div class="flex justify-between py-2">
                            <span class="text-on-surface-variant"
                                >Emergency phone</span
                            >
                            <span class="font-semibold">{{
                                client.next_of_kin.phone
                            }}</span>
                        </div>
                    </div>
                </section>

                <section
                    class="space-y-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-5 lg:col-span-3"
                >
                    <div class="flex items-center justify-between">
                        <h2 class="font-headline-sm text-headline-sm">
                            Documents ({{ documents.length }})
                        </h2>
                        <Button
                            v-if="canEdit"
                            size="sm"
                            variant="outline"
                            @click="uploadOpen = true"
                        >
                            <Upload class="mr-1.5 size-3.5" />
                            Upload
                        </Button>
                    </div>

                    <p
                        v-if="documents.length === 0"
                        class="font-body-sm text-body-sm text-on-surface-variant"
                    >
                        No documents.
                    </p>

                    <div v-else class="space-y-2">
                        <div
                            v-for="doc in documents"
                            :key="doc.id"
                            class="flex items-center justify-between gap-2 rounded-lg border border-outline-variant p-2.5 font-body-sm text-body-sm"
                        >
                            <a
                                :href="doc.download_url"
                                target="_blank"
                                rel="noopener"
                                class="flex min-w-0 flex-1 items-center gap-2 hover:underline"
                            >
                                <FileText
                                    class="size-4 shrink-0 text-primary"
                                />
                                <div class="min-w-0">
                                    <p class="truncate font-semibold">
                                        {{ doc.original_name }}
                                    </p>
                                    <p class="text-on-surface-variant">
                                        {{ documentTypeLabel(doc.type) }} ·
                                        {{ fileSize(doc.size) }}
                                    </p>
                                </div>
                            </a>
                            <button
                                v-if="canEdit"
                                type="button"
                                class="text-error rounded p-1 hover:bg-error-container/40"
                                @click="deleteDocument(doc.id)"
                            >
                                <Trash2 class="size-3.5" />
                            </button>
                        </div>
                    </div>

                    <div class="flex flex-wrap gap-2 pt-1">
                        <Link
                            v-if="canEdit"
                            href="/bookings/new"
                            class="flex-1"
                        >
                            <Button variant="outline" class="w-full">
                                <Plus class="mr-1.5 size-4" />
                                Book
                            </Button>
                        </Link>
                        <Button
                            v-if="isManager"
                            variant="destructive"
                            :disabled="deleting"
                            @click="deleteClient"
                        >
                            <Trash2 class="mr-1.5 size-4" />
                            Delete
                        </Button>
                    </div>
                </section>
            </div>
        </template>

        <!-- Edit dialog -->
        <Dialog v-model:open="editOpen">
            <DialogContent class="max-w-lg">
                <DialogHeader>
                    <DialogTitle>Update client record</DialogTitle>
                    <DialogDescription>
                        Changes are logged in the agency audit trail.
                    </DialogDescription>
                </DialogHeader>
                <div class="grid gap-3 py-2">
                    <p
                        v-if="editError"
                        class="rounded-md bg-error-container/50 p-2.5 font-body-sm text-body-sm text-on-error-container"
                    >
                        {{ editError }}
                    </p>
                    <div class="grid gap-1">
                        <Label>Passport full name</Label>
                        <Input v-model="editForm.name" />
                    </div>
                    <div class="grid gap-3 sm:grid-cols-2">
                        <div class="grid gap-1">
                            <Label>Phone</Label>
                            <Input v-model="editForm.phone" />
                        </div>
                        <div class="grid gap-1">
                            <Label>Email</Label>
                            <Input v-model="editForm.email" type="email" />
                        </div>
                    </div>
                    <div class="grid gap-1">
                        <Label>Residential address</Label>
                        <Input v-model="editForm.address" />
                    </div>
                    <div class="grid gap-3 sm:grid-cols-2">
                        <div class="grid gap-1">
                            <Label>Next of kin name</Label>
                            <Input v-model="editForm.next_of_kin_name" />
                        </div>
                        <div class="grid gap-1">
                            <Label>Next of kin phone</Label>
                            <Input v-model="editForm.next_of_kin_phone" />
                        </div>
                    </div>
                    <div class="grid gap-3 sm:grid-cols-2">
                        <div class="grid gap-1">
                            <Label>Relationship</Label>
                            <Input
                                v-model="editForm.next_of_kin_relationship"
                            />
                        </div>
                        <div class="grid gap-1">
                            <Label>Next of kin address</Label>
                            <Input v-model="editForm.next_of_kin_address" />
                        </div>
                    </div>
                    <div class="grid gap-1">
                        <Label>Notes</Label>
                        <Input v-model="editForm.notes" />
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" @click="editOpen = false">
                        Cancel
                    </Button>
                    <Button
                        class="bg-primary-container text-on-primary hover:bg-primary"
                        :disabled="savingEdit"
                        @click="submitEdit"
                    >
                        <BadgeCheck class="mr-1.5 size-4" />
                        {{ savingEdit ? 'Saving…' : 'Save changes' }}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>

        <!-- Upload KYC dialog -->
        <Dialog v-model:open="uploadOpen">
            <DialogContent class="max-w-md">
                <DialogHeader>
                    <DialogTitle>Upload KYC document</DialogTitle>
                    <DialogDescription>
                        Accepted formats: JPG, PNG, PDF up to 5 MB.
                    </DialogDescription>
                </DialogHeader>
                <div class="space-y-4 py-2">
                    <div class="flex flex-wrap gap-2">
                        <button
                            v-for="t in ['passport', 'photo', 'other'] as const"
                            :key="t"
                            type="button"
                            class="rounded-full border px-3 py-1 font-body-sm text-body-sm font-semibold transition"
                            :class="
                                uploadType === t
                                    ? 'border-primary-container bg-primary-container text-on-primary'
                                    : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant'
                            "
                            @click="uploadType = t"
                        >
                            {{ documentTypeLabel(t) }}
                        </button>
                    </div>
                    <Input
                        type="file"
                        accept=".jpg,.jpeg,.png,.pdf"
                        @change="onFileSelected"
                    />
                </div>
                <DialogFooter>
                    <Button variant="outline" @click="uploadOpen = false">
                        Cancel
                    </Button>
                    <Button
                        class="bg-primary-container text-on-primary hover:bg-primary"
                        :disabled="!uploadFile || uploading"
                        @click="submitUpload"
                    >
                        <Upload class="mr-1.5 size-4" />
                        {{ uploading ? 'Uploading…' : 'Upload file' }}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    </div>
</template>
