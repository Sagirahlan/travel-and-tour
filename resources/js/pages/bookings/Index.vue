<script setup lang="ts">
import { Head, Link } from '@inertiajs/vue3';
import {
    ArrowUpRight,
    CalendarDays,
    Plus,
    QrCode,
    Search,
    Ticket,
    Wallet,
} from '@lucide/vue';
import { onMounted, ref, watch } from 'vue';
import StatusBadge from '@/components/steadfasttech/StatusBadge.vue';
import ShowMoreButton from '@/components/ShowMoreButton.vue';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useRole } from '@/composables/useRole';
import { useShowMore } from '@/composables/useShowMore';
import { api } from '@/lib/api';
import { formatDate, formatNaira, staffCode, titleCase } from '@/lib/format';
import type { Booking, PackageType } from '@/types/steadfasttech';

defineOptions({
    layout: {
        breadcrumbs: [
            { title: 'Dashboard', href: '/dashboard' },
            { title: 'Bookings', href: '/bookings' },
        ],
    },
});

const { canEdit } = useRole();

const search = ref('');
const debouncedSearch = ref('');
const status = ref('');
const packageId = ref<number | null>(null);
const packages = ref<PackageType[]>([]);
const bookings = ref<Booking[]>([]);
const total = ref(0);
const page = ref(1);
const lastPage = ref(1);
const loading = ref(true);
const loadingMore = ref(false);

const { visibleItems, expanded, hasMore, toggle } = useShowMore(bookings, 4);

let timer: ReturnType<typeof setTimeout> | null = null;
watch(search, (val) => {
    if (timer) {
        clearTimeout(timer);
    }
    timer = setTimeout(() => {
        debouncedSearch.value = val.trim();
    }, 300);
});

const statusFilters = [
    { key: '', label: 'All statuses' },
    { key: 'awaiting_deposit', label: 'Awaiting deposit' },
    { key: 'active', label: 'Active' },
    { key: 'paid', label: 'Paid in full' },
    { key: 'cancelled', label: 'Cancelled' },
    { key: 'refunded', label: 'Refunded' },
];

async function fetchBookings(nextPage = 1, append = false) {
    if (append) {
        loadingMore.value = true;
    } else {
        loading.value = true;
    }
    try {
        const res = await api.bookings.list({
            search: debouncedSearch.value || undefined,
            status: status.value || undefined,
            package_id: packageId.value ?? undefined,
            page: nextPage,
        });
        bookings.value = append ? [...bookings.value, ...res.data] : res.data;
        page.value = res.meta?.current_page ?? nextPage;
        lastPage.value = res.meta?.last_page ?? 1;
        total.value = res.meta?.total ?? bookings.value.length;
    } finally {
        loading.value = false;
        loadingMore.value = false;
    }
}

watch([debouncedSearch, status, packageId], () => {
    void fetchBookings(1, false);
});

onMounted(async () => {
    try {
        packages.value = await api.packageTypes.list();
    } catch {
        // Ignore
    }
    await fetchBookings(1, false);
});
</script>

<template>
    <Head title="Bookings & Manifests" />

    <div class="mx-auto flex w-full max-w-7xl flex-col gap-5 p-4 md:p-6">
        <div
            class="flex flex-col justify-between gap-4 sm:flex-row sm:items-center"
        >
            <div>
                <p
                    class="text-xs font-semibold tracking-wider text-muted-foreground uppercase"
                >
                    {{ total }} manifest{{ total === 1 ? '' : 's' }}
                </p>
                <h1 class="text-2xl font-bold tracking-tight">
                    Bookings &amp; Manifests
                </h1>
                <p class="text-sm text-muted-foreground">
                    Filter by reference, manifest tag, status, or travel
                    package.
                </p>
            </div>
            <Link v-if="canEdit" href="/bookings/new">
                <Button class="bg-[#0E6B5C] text-white hover:bg-[#0A4C42]">
                    <Plus class="mr-1.5 size-4" />
                    New booking
                </Button>
            </Link>
        </div>

        <Card>
            <CardContent class="space-y-3 p-4">
                <div class="relative">
                    <Search
                        class="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                    />
                    <Input
                        v-model="search"
                        placeholder="Search client name, phone, booking ref or tag…"
                        class="pl-9"
                    />
                </div>
                <div class="flex flex-wrap gap-2">
                    <button
                        v-for="item in statusFilters"
                        :key="item.key || 'all'"
                        type="button"
                        class="rounded-full border px-3 py-1 text-xs font-semibold transition"
                        :class="
                            status === item.key
                                ? 'border-[#0D1B2A] bg-[#0D1B2A] text-white'
                                : 'border-border hover:bg-muted'
                        "
                        @click="status = item.key"
                    >
                        {{ item.label }}
                    </button>
                </div>
                <div v-if="packages.length" class="flex flex-wrap gap-2">
                    <button
                        type="button"
                        class="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                        :class="
                            packageId === null
                                ? 'border-emerald-700 bg-emerald-700 text-white'
                                : 'border-border bg-muted/40'
                        "
                        @click="packageId = null"
                    >
                        All packages
                    </button>
                    <button
                        v-for="pkg in packages"
                        :key="pkg.id"
                        type="button"
                        class="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                        :class="
                            packageId === pkg.id
                                ? 'border-emerald-700 bg-emerald-700 text-white'
                                : 'border-border bg-muted/40'
                        "
                        @click="
                            packageId = packageId === pkg.id ? null : pkg.id
                        "
                    >
                        {{ pkg.name }}
                    </button>
                </div>
            </CardContent>
        </Card>

        <div v-if="loading" class="grid gap-4 md:grid-cols-2">
            <Skeleton class="h-44 rounded-xl" />
            <Skeleton class="h-44 rounded-xl" />
        </div>

        <Card v-else-if="bookings.length === 0">
            <CardContent
                class="flex flex-col items-center gap-2 p-10 text-center"
            >
                <Ticket class="size-9 text-muted-foreground" />
                <p class="font-semibold">No matching bookings</p>
                <p class="text-sm text-muted-foreground">
                    Try clearing your search or status filter.
                </p>
            </CardContent>
        </Card>

        <template v-else>
            <div class="grid gap-4 md:grid-cols-2">
                <Card
                    v-for="b in visibleItems"
                    :key="b.id"
                    class="transition hover:border-emerald-500/40"
                >
                    <CardContent class="space-y-3 p-5">
                        <div class="flex items-start justify-between gap-2">
                            <div class="space-y-1">
                                <div
                                    class="flex flex-wrap items-center gap-1.5"
                                >
                                    <span
                                        v-if="b.tag_number"
                                        class="rounded-md bg-[#0D1B2A] px-2 py-0.5 font-mono text-xs font-bold text-white"
                                    >
                                        {{ b.tag_number }}
                                    </span>
                                    <span
                                        v-else
                                        class="rounded-md bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700"
                                    >
                                        Untagged
                                    </span>
                                    <span
                                        class="font-mono text-xs text-muted-foreground"
                                    >
                                        {{ b.reference }}
                                    </span>
                                </div>
                                <Link
                                    :href="`/clients/${b.client.id}`"
                                    class="block text-base font-bold hover:underline"
                                >
                                    {{ b.client.name }}
                                </Link>
                                <p class="text-xs text-muted-foreground">
                                    {{ b.package.name }} ·
                                    {{ b.travellers_count }} Pax ·
                                    {{ titleCase(b.season) }} season
                                </p>
                            </div>
                            <StatusBadge :status="b.status" size="sm" />
                        </div>

                        <div class="space-y-1">
                            <div class="flex justify-between text-xs">
                                <span>
                                    Paid {{ formatNaira(b.amount_paid) }}
                                </span>
                                <span class="font-semibold">
                                    {{ b.progress_percent }}% · Total
                                    {{ formatNaira(b.total_amount) }}
                                </span>
                            </div>
                            <div
                                class="h-1.5 w-full overflow-hidden rounded-full bg-muted"
                            >
                                <div
                                    class="h-full rounded-full"
                                    :class="
                                        b.deposit_paid
                                            ? 'bg-emerald-600'
                                            : 'bg-amber-500'
                                    "
                                    :style="{ width: `${b.progress_percent}%` }"
                                />
                            </div>
                        </div>

                        <div
                            class="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs text-muted-foreground"
                        >
                            <span class="inline-flex items-center gap-1">
                                <CalendarDays class="size-3.5" />
                                {{
                                    b.departure_date
                                        ? formatDate(b.departure_date, 'short')
                                        : 'Date TBD'
                                }}
                                ·
                                {{
                                    b.staff
                                        ? `${b.staff.name} (${staffCode(b.staff.id)})`
                                        : 'Desk'
                                }}
                            </span>
                            <div class="flex items-center gap-1.5">
                                <Link
                                    v-if="
                                        b.balance > 0 &&
                                        !['cancelled', 'refunded'].includes(
                                            b.status,
                                        )
                                    "
                                    :href="`/bookings/${b.id}/payment`"
                                    class="inline-flex items-center gap-1 rounded-lg bg-[#C9A227] px-2.5 py-1 text-xs font-bold text-[#0D1B2A]"
                                >
                                    <Wallet class="size-3.5" />
                                    {{ b.deposit_paid ? 'Pay' : 'Deposit' }}
                                </Link>
                                <Link
                                    :href="`/bookings/${b.id}`"
                                    class="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold text-foreground hover:bg-muted"
                                >
                                    <QrCode class="size-3.5" />
                                    Manage
                                    <ArrowUpRight class="size-3" />
                                </Link>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>

            <ShowMoreButton
                v-if="hasMore"
                :expanded="expanded"
                :count="bookings.length"
                @toggle="toggle"
            />

            <div v-if="page < lastPage" class="flex justify-center">
                <Button
                    variant="outline"
                    :disabled="loadingMore"
                    @click="fetchBookings(page + 1, true)"
                >
                    {{ loadingMore ? 'Loading…' : 'Load more' }}
                </Button>
            </div>
        </template>
    </div>
</template>
