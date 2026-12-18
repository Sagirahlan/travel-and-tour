<script setup lang="ts">
import { Head, Link } from '@inertiajs/vue3';
import {
    AlertTriangle,
    Banknote,
    CalendarClock,
    QrCode,
    RefreshCw,
    ShieldCheck,
    Tag,
    UserPlus,
    Users,
    Wallet,
    Zap,
} from '@lucide/vue';
import { computed, onMounted, ref, watch } from 'vue';
import { Skeleton } from '@/components/ui/skeleton';
import { useRole } from '@/composables/useRole';
import { api } from '@/lib/api';
import {
    formatDate,
    formatNaira,
    methodLabel,
    paymentTypeLabel,
    percent,
} from '@/lib/format';
import type {
    Booking,
    DashboardData,
    PackageType,
} from '@/types/steadfasttech';

defineOptions({
    layout: {
        breadcrumbs: [{ title: 'Operations Dashboard', href: '/dashboard' }],
    },
});

const { user, canEdit } = useRole();

const loading = ref(true);
const refreshing = ref(false);
const error = ref<string | null>(null);
const dashboard = ref<DashboardData | null>(null);
const packages = ref<PackageType[]>([]);
const bookings = ref<Booking[]>([]);
const totalManifests = ref(0);
const pendingCount = ref(0);
const selectedPackageId = ref<number | null>(null);

function greeting(): string {
    const hour = new Date().getHours();
    if (hour < 12) {
        return 'Good morning';
    }
    if (hour < 17) {
        return 'Good afternoon';
    }
    return 'Good evening';
}

const stats = computed(() => dashboard.value?.stats ?? null);
const depositPercent = computed(
    () => dashboard.value?.settings?.deposit_percent ?? 30,
);
const contractedSum = computed(() =>
    stats.value
        ? stats.value.total_collected + stats.value.outstanding_balances
        : 0,
);
const collectionPct = computed(() =>
    stats.value ? percent(stats.value.total_collected, contractedSum.value) : 0,
);

async function loadBookings() {
    const res = await api.bookings.list({
        package_id: selectedPackageId.value ?? undefined,
        page: 1,
    });
    bookings.value = res.data;
    totalManifests.value = res.meta?.total ?? res.data.length;
}

async function loadAll(isRefresh = false) {
    if (isRefresh) {
        refreshing.value = true;
    } else {
        loading.value = true;
    }
    error.value = null;

    try {
        const [dash, pkgList, pendingRes] = await Promise.all([
            api.dashboard(),
            api.packageTypes.list(),
            api.bookings.list({ status: 'awaiting_deposit' }),
        ]);
        dashboard.value = dash;
        packages.value = pkgList;
        pendingCount.value = pendingRes.meta?.total ?? pendingRes.data.length;
        await loadBookings();
    } catch (err) {
        error.value =
            err instanceof Error
                ? err.message
                : 'Unable to load the operations dashboard.';
    } finally {
        loading.value = false;
        refreshing.value = false;
    }
}

watch(selectedPackageId, () => {
    void loadBookings();
});

onMounted(() => {
    void loadAll();
});
</script>

<template>
    <Head title="Operations Dashboard" />

    <div
        class="mx-auto flex w-full max-w-[1440px] flex-col gap-space-xl p-4 md:p-6"
    >
        <!-- Welcome header -->
        <section
            class="flex flex-col justify-between gap-4 rounded-xl border border-outline-variant bg-surface-container-lowest p-5 lg:flex-row lg:items-center"
        >
            <div>
                <div class="mb-1 flex items-center gap-2">
                    <span
                        class="font-label-caption text-label-caption tracking-wider text-on-surface-variant uppercase"
                    >
                        Operations
                    </span>
                    <span class="size-1 rounded-full bg-outline-variant" />
                    <span class="font-label-tag text-label-tag text-primary">
                        {{
                            dashboard?.settings?.company_name ??
                            'Steadfast Tech'
                        }}
                    </span>
                </div>
                <h1 class="font-headline-lg text-headline-lg text-on-surface">
                    {{ greeting() }}, {{ user?.name ?? 'Desk Staff' }}
                </h1>
                <p
                    class="mt-1 font-body-md text-body-md text-on-surface-variant"
                >
                    <template v-if="pendingCount > 0">
                        {{ pendingCount }} booking{{
                            pendingCount === 1 ? '' : 's'
                        }}
                        awaiting deposit.
                    </template>
                    <template v-else>
                        All itineraries meet deposit policy.
                    </template>
                </p>
            </div>

            <div class="flex flex-wrap items-center gap-2">
                <span
                    class="inline-flex items-center gap-2 rounded-full border border-primary-fixed-dim bg-primary-fixed px-3 py-1.5 font-body-sm text-body-sm font-semibold text-on-primary-fixed"
                >
                    <span
                        class="size-2 rounded-full bg-primary-container"
                        :class="{
                            'animate-pulse': user?.is_active !== false,
                        }"
                    />
                    {{
                        user?.is_active !== false ? 'Shift Active' : 'Inactive'
                    }}
                </span>
                <span
                    class="inline-flex items-center gap-2 rounded-full border border-outline-variant bg-surface-container-low px-3 py-1.5 font-body-sm text-body-sm font-medium text-on-surface"
                >
                    <ShieldCheck class="size-4 text-primary-container" />
                    {{ depositPercent }}% Gate
                </span>
                <button
                    type="button"
                    class="inline-flex h-[34px] items-center gap-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest px-3 font-body-sm text-body-sm font-medium text-on-surface hover:bg-surface-container-low disabled:opacity-50"
                    :disabled="refreshing"
                    @click="loadAll(true)"
                >
                    <RefreshCw
                        class="size-3.5"
                        :class="{ 'animate-spin': refreshing }"
                    />
                    Refresh
                </button>
            </div>
        </section>

        <!-- Error -->
        <div
            v-if="error"
            class="border-error/30 rounded-xl border bg-error-container/40 p-5 font-body-sm text-body-sm text-on-error-container"
        >
            <p class="font-headline-sm text-headline-sm">
                Could not load dashboard
            </p>
            <p class="mt-1 opacity-90">{{ error }}</p>
            <button
                type="button"
                class="mt-3 rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-1.5 font-medium hover:bg-surface-container-low"
                @click="loadAll()"
            >
                Try again
            </button>
        </div>

        <!-- Loading -->
        <template v-else-if="loading">
            <Skeleton class="h-24 w-full rounded-xl" />
            <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Skeleton class="h-32 rounded-xl" />
                <Skeleton class="h-32 rounded-xl" />
                <Skeleton class="h-32 rounded-xl" />
                <Skeleton class="h-32 rounded-xl" />
            </div>
            <Skeleton class="h-64 w-full rounded-xl" />
        </template>

        <template v-else>
            <!-- KPI row -->
            <section
                class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
            >
                <div
                    class="flex flex-col justify-between gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-5"
                >
                    <div class="flex items-center justify-between">
                        <span
                            class="font-body-sm text-body-sm font-medium text-on-surface-variant"
                            >Clients</span
                        >
                        <Users class="size-5 text-primary-container" />
                    </div>
                    <div>
                        <p
                            class="font-headline-lg font-label-numeric text-headline-lg text-on-surface"
                        >
                            {{ stats?.clients_count ?? 0 }}
                        </p>
                        <p
                            class="mt-1 font-body-sm text-body-sm font-medium text-on-primary-fixed-variant"
                        >
                            +{{ stats?.clients_this_month ?? 0 }} this month
                        </p>
                    </div>
                </div>

                <div
                    class="flex flex-col justify-between gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-5"
                >
                    <div class="flex items-center justify-between">
                        <span
                            class="font-body-sm text-body-sm font-medium text-on-surface-variant"
                            >Deposits</span
                        >
                        <Banknote class="size-5 text-primary-container" />
                    </div>
                    <div>
                        <p
                            class="font-headline-lg font-label-numeric text-headline-lg text-on-surface"
                        >
                            {{
                                formatNaira(stats?.deposits_collected ?? 0, {
                                    compact: true,
                                })
                            }}
                        </p>
                        <div class="mt-2">
                            <div
                                class="mb-1 flex items-center justify-between font-body-sm text-body-sm text-on-surface-variant"
                            >
                                <span>{{ collectionPct }}% realized</span>
                            </div>
                            <div
                                class="h-1.5 w-full overflow-hidden rounded-full bg-surface-container-high"
                            >
                                <div
                                    class="h-full rounded-full bg-primary-container"
                                    :style="{ width: `${collectionPct}%` }"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                <div
                    class="flex flex-col justify-between gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-5"
                >
                    <div class="flex items-center justify-between">
                        <span
                            class="font-body-sm text-body-sm font-medium text-on-surface-variant"
                            >Receivables</span
                        >
                        <CalendarClock class="size-5 text-tertiary" />
                    </div>
                    <div>
                        <p
                            class="font-headline-lg font-label-numeric text-headline-lg text-on-surface"
                        >
                            {{
                                formatNaira(stats?.outstanding_balances ?? 0, {
                                    compact: true,
                                })
                            }}
                        </p>
                        <p
                            class="mt-1 font-body-sm text-body-sm font-medium text-on-tertiary-fixed-variant"
                        >
                            {{ pendingCount }} pending
                        </p>
                    </div>
                </div>

                <div
                    class="flex flex-col justify-between gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-5"
                >
                    <div class="flex items-center justify-between">
                        <span
                            class="font-body-sm text-body-sm font-medium text-on-surface-variant"
                            >Tags</span
                        >
                        <Tag class="size-5 text-primary-container" />
                    </div>
                    <div>
                        <p
                            class="font-headline-lg font-label-numeric text-headline-lg text-on-surface"
                        >
                            {{ stats?.active_bookings ?? 0 }}
                        </p>
                        <p
                            class="mt-1 font-body-sm text-body-sm font-medium text-on-surface-variant"
                        >
                            Valid
                        </p>
                    </div>
                </div>
            </section>

            <!-- Fast operational actions -->
            <section
                class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-4"
            >
                <div class="flex items-center gap-2">
                    <Zap class="size-5 text-primary-container" />
                    <span
                        class="font-headline-sm text-headline-sm text-on-surface"
                    >
                        Quick Actions
                    </span>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                    <Link
                        v-if="canEdit"
                        href="/bookings/new"
                        class="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-primary-container px-4 py-2 font-body-md text-body-md font-semibold text-on-primary transition-all hover:bg-primary active:scale-95"
                    >
                        <UserPlus class="size-4.5" />
                        New Booking
                    </Link>
                    <Link
                        href="/clients"
                        class="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-outline-variant bg-surface-container-low px-4 py-2 font-body-md text-body-md font-medium text-on-surface transition-all hover:bg-surface-container"
                    >
                        <QrCode class="size-4.5" />
                        Search Client
                    </Link>
                    <Link
                        href="/bookings"
                        class="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-tertiary-container px-4 py-2 font-body-md text-body-md font-semibold text-on-tertiary transition-all hover:bg-tertiary active:scale-95"
                    >
                        <Wallet class="size-4.5" />
                        Record Payment
                    </Link>
                </div>
            </section>

            <!-- Pending deposit warning -->
            <Link
                v-if="pendingCount > 0"
                href="/clients?filter=pending"
                class="flex items-start gap-3 rounded-xl border border-tertiary-fixed-dim bg-tertiary-fixed p-4 text-on-tertiary-fixed transition hover:brightness-[0.98]"
            >
                <AlertTriangle class="mt-0.5 size-5 shrink-0 text-tertiary" />
                <div class="flex-1">
                    <p class="font-headline-sm text-headline-sm">
                        {{ pendingCount }} booking{{
                            pendingCount === 1 ? '' : 's'
                        }}
                        below {{ depositPercent }}% deposit
                    </p>
                    <p
                        class="font-body-sm text-body-sm text-on-tertiary-fixed-variant"
                    >
                        Tag locks until deposit clears.
                    </p>
                </div>
            </Link>

            <!-- Recent bookings -->
            <section
                class="overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest"
            >
                <div
                    class="flex flex-col justify-between gap-3 border-b border-outline-variant p-5 md:flex-row md:items-center"
                >
                    <div>
                        <h2
                            class="font-headline-md text-headline-md text-on-surface"
                        >
                            Recent Bookings
                        </h2>
                        <p
                            class="font-body-sm text-body-sm text-on-surface-variant"
                        >
                            {{ totalManifests }} itineraries
                        </p>
                    </div>
                    <div
                        class="flex flex-wrap items-center gap-1 rounded-lg border border-outline-variant bg-surface-container-low p-1"
                    >
                        <button
                            type="button"
                            class="rounded-lg px-3 py-1.5 font-body-sm text-body-sm transition-all"
                            :class="
                                selectedPackageId === null
                                    ? 'bg-surface-container-lowest font-semibold text-primary shadow-sm'
                                    : 'font-medium text-on-surface-variant hover:text-on-surface'
                            "
                            @click="selectedPackageId = null"
                        >
                            All
                        </button>
                        <button
                            v-for="pkg in packages"
                            :key="pkg.id"
                            type="button"
                            class="rounded-lg px-3 py-1.5 font-body-sm text-body-sm transition-all"
                            :class="
                                selectedPackageId === pkg.id
                                    ? 'bg-surface-container-lowest font-semibold text-primary shadow-sm'
                                    : 'font-medium text-on-surface-variant hover:text-on-surface'
                            "
                            @click="
                                selectedPackageId =
                                    selectedPackageId === pkg.id ? null : pkg.id
                            "
                        >
                            {{ pkg.name }}
                        </button>
                    </div>
                </div>

                <div
                    v-if="bookings.length === 0"
                    class="p-6 font-body-sm text-body-sm text-on-surface-variant"
                >
                    No bookings match this itinerary filter yet.
                </div>

                <div v-else class="overflow-x-auto">
                    <table class="w-full border-collapse text-left">
                        <thead>
                            <tr
                                class="border-b border-outline-variant bg-surface-container-low"
                            >
                                <th
                                    class="px-5 py-3 font-label-caption text-label-caption text-on-surface-variant uppercase"
                                >
                                    Tag
                                </th>
                                <th
                                    class="px-5 py-3 font-label-caption text-label-caption text-on-surface-variant uppercase"
                                >
                                    Client
                                </th>
                                <th
                                    class="px-5 py-3 font-label-caption text-label-caption text-on-surface-variant uppercase"
                                >
                                    Value
                                </th>
                                <th
                                    class="px-5 py-3 font-label-caption text-label-caption text-on-surface-variant uppercase"
                                >
                                    Progress
                                </th>
                                <th
                                    class="px-5 py-3 text-right font-label-caption text-label-caption text-on-surface-variant uppercase"
                                >
                                    Status
                                </th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-outline-variant">
                            <tr
                                v-for="booking in bookings.slice(0, 8)"
                                :key="booking.id"
                                class="transition-colors hover:bg-surface-container-low"
                            >
                                <td class="px-5 py-4 whitespace-nowrap">
                                    <Link
                                        :href="`/bookings/${booking.id}`"
                                        class="inline-block rounded border border-outline-variant bg-surface-container-low px-2 py-0.5 font-label-tag text-label-tag text-on-surface"
                                    >
                                        {{ booking.tag_number ?? 'NO TAG' }}
                                    </Link>
                                    <p
                                        class="mt-1 font-body-sm text-body-sm text-on-surface-variant"
                                    >
                                        {{ booking.reference }}
                                    </p>
                                </td>
                                <td class="px-5 py-4">
                                    <Link
                                        :href="`/clients/${booking.client.id}`"
                                        class="font-headline-sm text-headline-sm text-on-surface hover:text-primary"
                                    >
                                        {{ booking.client.name }}
                                    </Link>
                                    <p
                                        class="font-body-sm text-body-sm text-on-surface-variant"
                                    >
                                        {{ booking.package.name }} ·
                                        {{ booking.travellers_count }} Pax
                                    </p>
                                </td>
                                <td class="px-5 py-4 whitespace-nowrap">
                                    <span
                                        class="font-label-numeric text-label-numeric text-on-surface"
                                    >
                                        {{
                                            formatNaira(booking.total_amount, {
                                                compact: true,
                                            })
                                        }}
                                    </span>
                                </td>
                                <td class="min-w-[180px] px-5 py-4">
                                    <div
                                        class="mb-1 flex items-center justify-between"
                                    >
                                        <span
                                            class="font-body-sm text-body-sm font-medium"
                                            :class="
                                                !booking.deposit_paid
                                                    ? 'text-error'
                                                    : 'text-on-surface'
                                            "
                                        >
                                            {{ booking.progress_percent }}%
                                            collected
                                        </span>
                                    </div>
                                    <div
                                        class="h-1.5 w-full overflow-hidden rounded-full"
                                        :class="
                                            !booking.deposit_paid
                                                ? 'bg-error-container'
                                                : 'bg-surface-container-high'
                                        "
                                    >
                                        <div
                                            class="h-full rounded-full"
                                            :class="
                                                !booking.deposit_paid
                                                    ? 'bg-error'
                                                    : 'bg-primary-container'
                                            "
                                            :style="{
                                                width: `${booking.progress_percent}%`,
                                            }"
                                        />
                                    </div>
                                </td>
                                <td
                                    class="px-5 py-4 text-right whitespace-nowrap"
                                >
                                    <span
                                        v-if="booking.tag_number"
                                        class="inline-flex items-center gap-1.5 rounded-full bg-primary-fixed px-2.5 py-1 font-body-sm text-body-sm font-medium text-on-primary-fixed"
                                    >
                                        <span
                                            class="size-1.5 rounded-full bg-primary-container"
                                        />
                                        Tag Issued
                                    </span>
                                    <span
                                        v-else
                                        class="inline-flex items-center gap-1.5 rounded-full bg-tertiary-fixed px-2.5 py-1 font-body-sm text-body-sm font-medium text-on-tertiary-fixed"
                                    >
                                        <span
                                            class="size-1.5 rounded-full bg-tertiary-container"
                                        />
                                        No Tag Issued
                                    </span>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>

                <div
                    class="flex items-center justify-between border-t border-outline-variant bg-surface-container-low px-5 py-3"
                >
                    <span
                        class="font-body-sm text-body-sm text-on-surface-variant"
                    >
                        {{ Math.min(bookings.length, 8) }} of
                        {{ totalManifests }}
                    </span>
                    <Link
                        href="/bookings"
                        class="font-body-sm text-body-sm font-semibold text-primary hover:underline"
                    >
                        View all →
                    </Link>
                </div>
            </section>

            <!-- Collections + package mix -->
            <div class="grid gap-6 lg:grid-cols-12">
                <section
                    class="overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest lg:col-span-7"
                >
                    <div
                        class="flex items-center justify-between border-b border-outline-variant p-5"
                    >
                        <div>
                            <h2
                                class="font-headline-md text-headline-md text-on-surface"
                            >
                                Collections
                            </h2>
                        </div>
                        <Link
                            href="/reports"
                            class="font-body-sm text-body-sm font-semibold text-primary hover:underline"
                        >
                            Reports →
                        </Link>
                    </div>

                    <div class="divide-y divide-outline-variant/60">
                        <div
                            v-if="
                                !dashboard?.recent_payments ||
                                dashboard.recent_payments.length === 0
                            "
                            class="p-5 font-body-sm text-body-sm text-on-surface-variant"
                        >
                            No payments posted yet.
                        </div>
                        <Link
                            v-for="payment in dashboard?.recent_payments ?? []"
                            :key="payment.id"
                            :href="`/bookings/${payment.booking_id}/receipt/${payment.id}`"
                            class="flex items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-surface-container-low/60"
                        >
                            <div class="min-w-0 flex-1">
                                <p
                                    class="truncate font-headline-sm text-headline-sm"
                                >
                                    {{ paymentTypeLabel(payment.type) }}
                                </p>
                                <p
                                    class="truncate font-body-sm text-body-sm text-on-surface-variant"
                                >
                                    {{ formatDate(payment.paid_at) }} ·
                                    {{ methodLabel(payment.method) }}
                                    <template
                                        v-if="payment.booking?.tag_number"
                                    >
                                        · {{ payment.booking.tag_number }}
                                    </template>
                                </p>
                            </div>
                            <div class="text-right">
                                <p
                                    class="font-label-numeric text-label-numeric"
                                    :class="
                                        payment.type === 'refund'
                                            ? 'text-error'
                                            : 'text-primary'
                                    "
                                >
                                    {{ payment.type === 'refund' ? '−' : '+'
                                    }}{{
                                        formatNaira(payment.amount, {
                                            compact: true,
                                        })
                                    }}
                                </p>
                                <p
                                    v-if="payment.receipt_number"
                                    class="font-label-tag text-label-tag text-on-surface-variant"
                                >
                                    {{ payment.receipt_number }}
                                </p>
                            </div>
                        </Link>
                    </div>
                </section>

                <section
                    v-if="dashboard?.package_breakdown?.length"
                    class="space-y-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-4 lg:col-span-5"
                >
                    <p
                        class="font-label-caption text-label-caption tracking-wider text-on-surface-variant uppercase"
                    >
                        Package Mix
                    </p>
                    <div
                        v-for="row in dashboard.package_breakdown"
                        :key="row.package.id"
                        class="space-y-1"
                    >
                        <div
                            class="flex justify-between font-body-sm text-body-sm"
                        >
                            <span class="font-semibold text-on-surface">
                                {{ row.package.name }} ({{ row.bookings }})
                            </span>
                            <span class="text-on-surface-variant">
                                {{
                                    formatNaira(row.collected, {
                                        compact: true,
                                    })
                                }}
                                /
                                {{ formatNaira(row.total, { compact: true }) }}
                            </span>
                        </div>
                        <div
                            class="h-1.5 w-full overflow-hidden rounded-full bg-surface-container"
                        >
                            <div
                                class="h-full rounded-full bg-primary-container"
                                :style="{
                                    width: `${percent(row.collected, row.total)}%`,
                                }"
                            />
                        </div>
                    </div>
                </section>
            </div>
        </template>
    </div>
</template>
