<script setup lang="ts">
import { Head, Link } from '@inertiajs/vue3';
import {
    ArrowRight,
    MessageCircle,
    Phone,
    Search,
    UserPlus,
    Users,
    Wallet,
} from '@lucide/vue';
import { computed, onMounted, ref, watch } from 'vue';
import PackageIcon from '@/components/steadfasttech/PackageIcon.vue';
import ShowMoreButton from '@/components/ShowMoreButton.vue';
import { Skeleton } from '@/components/ui/skeleton';
import { useRole } from '@/composables/useRole';
import { useShowMore } from '@/composables/useShowMore';
import { api } from '@/lib/api';
import {
    formatNaira,
    percent,
    phoneHref,
    staffCode,
    whatsappUrl,
} from '@/lib/format';
import type { Client, PackageType } from '@/types/steadfasttech';

defineOptions({
    layout: {
        breadcrumbs: [
            { title: 'Dashboard', href: '/dashboard' },
            { title: 'Client Directory', href: '/clients' },
        ],
    },
});

type DirectoryFilter = 'all' | 'tagged' | 'pending' | 'cleared';

const { canEdit } = useRole();

const params =
    typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search)
        : new URLSearchParams();
const initialFilter: DirectoryFilter =
    params.get('filter') === 'pending' ? 'pending' : 'all';

const search = ref(params.get('search') ?? '');
const debouncedSearch = ref(search.value.trim());
const filter = ref<DirectoryFilter>(initialFilter);
const packageId = ref<number | null>(null);
const packages = ref<PackageType[]>([]);
const clients = ref<Client[]>([]);
const total = ref(0);
const page = ref(1);
const lastPage = ref(1);
const loading = ref(true);
const error = ref<string | null>(null);

let searchTimer: ReturnType<typeof setTimeout> | null = null;
watch(search, (val) => {
    if (searchTimer) {
        clearTimeout(searchTimer);
    }
    searchTimer = setTimeout(() => {
        debouncedSearch.value = val.trim();
    }, 300);
});

async function fetchClients(nextPage = 1) {
    loading.value = true;
    error.value = null;

    try {
        const res = await api.clients.list({
            search: debouncedSearch.value || undefined,
            package_id: packageId.value ?? undefined,
            page: nextPage,
        });
        clients.value = res.data;
        page.value = res.meta?.current_page ?? nextPage;
        lastPage.value = res.meta?.last_page ?? 1;
        total.value = res.meta?.total ?? clients.value.length;
    } catch (err) {
        error.value =
            err instanceof Error
                ? err.message
                : 'Could not load the client directory.';
    } finally {
        loading.value = false;
    }
}

watch([debouncedSearch, packageId], () => {
    void fetchClients(1);
});

onMounted(async () => {
    try {
        packages.value = await api.packageTypes.list();
    } catch {
        // Ignore package filter load errors
    }
    await fetchClients(1);
});

const visibleClients = computed(() =>
    clients.value.filter((client) => {
        const booking = client.latest_booking;
        if (filter.value === 'tagged') {
            return Boolean(booking?.tag_number);
        }
        if (filter.value === 'pending') {
            return Boolean(booking) && !booking!.deposit_paid;
        }
        if (filter.value === 'cleared') {
            return Boolean(booking) && booking!.balance <= 0;
        }
        return true;
    }),
);

const {
    visibleItems: displayedClients,
    expanded,
    hasMore,
    toggle,
} = useShowMore(visibleClients, 5);

const counts = computed(() => ({
    all: clients.value.length,
    tagged: clients.value.filter((c) => c.latest_booking?.tag_number).length,
    pending: clients.value.filter(
        (c) => c.latest_booking && !c.latest_booking.deposit_paid,
    ).length,
    cleared: clients.value.filter(
        (c) => c.latest_booking && c.latest_booking.balance <= 0,
    ).length,
}));

const filterTabs: { key: DirectoryFilter; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'tagged', label: 'Tagged' },
    { key: 'pending', label: 'Pending' },
    { key: 'cleared', label: 'Cleared' },
];

const pageNumbers = computed(() => {
    const window = 2;
    const pages: number[] = [];
    for (
        let p = Math.max(1, page.value - window);
        p <= Math.min(lastPage.value, page.value + window);
        p++
    ) {
        pages.push(p);
    }
    return pages;
});

function goToPage(target: number) {
    if (target < 1 || target > lastPage.value || loading.value) {
        return;
    }
    void fetchClients(target);
}

function buildReminderLink(client: Client): string {
    const booking = client.latest_booking;
    const msg = `Hello ${client.name}, a balance of ${formatNaira(
        booking?.balance ?? client.outstanding,
    )} remains on your ${booking?.package.name ?? 'travel'} booking${
        booking?.tag_number ? ` (${booking.tag_number})` : ''
    }. Kindly settle at the Steadfast Tech desk.`;
    return whatsappUrl(client.phone, msg);
}

const packageChipClass = (index: number): string =>
    [
        'bg-primary-fixed text-on-primary-fixed',
        'bg-secondary-container text-on-secondary-fixed',
        'bg-tertiary-fixed text-on-tertiary-fixed',
    ][index % 3];

function packageChip(client: Client): string {
    const idx = packages.value.findIndex(
        (p) => p.id === client.latest_booking?.package.id,
    );
    return packageChipClass(idx < 0 ? 0 : idx);
}
</script>

<template>
    <Head title="Client Directory" />

    <div class="mx-auto flex w-full max-w-[1440px] flex-col gap-5 p-4 md:p-6">
        <!-- Page header -->
        <div class="flex flex-wrap items-center justify-between gap-4">
            <div>
                <div class="flex items-center gap-3">
                    <h1
                        class="font-headline-lg text-headline-lg text-on-surface"
                    >
                        Client Directory
                    </h1>
                    <span
                        class="rounded-full border border-outline-variant/60 bg-surface-container px-2.5 py-1 font-label-numeric text-label-numeric text-primary"
                    >
                        {{ total }} records
                    </span>
                </div>
            </div>
            <Link v-if="canEdit" href="/bookings/new">
                <span
                    class="flex min-h-[48px] items-center gap-2 rounded-lg bg-primary-container px-5 font-headline-sm text-headline-sm text-on-primary transition-all duration-150 hover:bg-primary active:scale-[0.98]"
                >
                    <UserPlus class="size-4.5" />
                    New Client
                </span>
            </Link>
        </div>

        <!-- Search & filters -->
        <section
            class="space-y-4 rounded-xl border border-outline-variant bg-surface-container-lowest p-4"
        >
            <div class="relative w-full">
                <Search
                    class="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-on-surface-variant"
                />
                <input
                    v-model="search"
                    type="search"
                    placeholder="Search name, tag, phone or NIN"
                    class="h-11 w-full rounded-lg border border-outline-variant bg-surface-container-lowest pr-4 pl-11 font-body-md text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary-container focus:ring-1 focus:ring-primary-container focus:outline-none"
                />
            </div>

            <div class="flex flex-wrap items-center justify-between gap-4 pt-1">
                <div class="flex flex-wrap items-center gap-2">
                    <span
                        class="mr-1 font-label-caption text-label-caption text-on-surface-variant uppercase"
                        >Status:</span
                    >
                    <button
                        v-for="tab in filterTabs"
                        :key="tab.key"
                        type="button"
                        class="rounded-full px-3 py-1.5 font-body-sm text-body-sm transition-all"
                        :class="
                            filter === tab.key
                                ? 'bg-primary-container font-semibold text-on-primary'
                                : 'border border-outline-variant bg-surface-container-low font-medium text-on-surface-variant hover:bg-surface-container'
                        "
                        @click="filter = tab.key"
                    >
                        {{ tab.label }}
                        <span
                            class="ml-1 font-label-numeric text-label-numeric"
                            >{{ counts[tab.key] }}</span
                        >
                    </button>
                </div>

                <div
                    v-if="packages.length"
                    class="flex flex-wrap items-center gap-1.5"
                >
                    <span
                        class="mr-1 font-label-caption text-label-caption text-on-surface-variant uppercase"
                        >Package:</span
                    >
                    <button
                        type="button"
                        class="rounded-lg px-3 py-1.5 font-body-sm text-body-sm transition-all"
                        :class="
                            packageId === null
                                ? 'bg-secondary-container font-semibold text-on-secondary-fixed'
                                : 'border border-outline-variant bg-surface-container-lowest font-medium text-on-surface-variant hover:bg-surface-container-low'
                        "
                        @click="packageId = null"
                    >
                        All
                    </button>
                    <button
                        v-for="pkg in packages"
                        :key="pkg.id"
                        type="button"
                        class="rounded-lg px-3 py-1.5 font-body-sm text-body-sm transition-all"
                        :class="
                            packageId === pkg.id
                                ? 'bg-secondary-container font-semibold text-on-secondary-fixed'
                                : 'border border-outline-variant bg-surface-container-lowest font-medium text-on-surface-variant hover:bg-surface-container-low'
                        "
                        @click="
                            packageId = packageId === pkg.id ? null : pkg.id
                        "
                    >
                        {{ pkg.name }}
                    </button>
                </div>
            </div>
        </section>

        <!-- Error -->
        <div
            v-if="error"
            class="border-error/30 rounded-xl border bg-error-container/40 p-5 text-sm text-on-error-container"
        >
            <p class="font-semibold">{{ error }}</p>
            <button
                type="button"
                class="mt-3 rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-1.5 font-body-sm text-body-sm font-medium hover:bg-surface-container-low"
                @click="fetchClients(1)"
            >
                Try again
            </button>
        </div>

        <!-- Loading -->
        <div
            v-else-if="loading"
            class="space-y-2 rounded-xl border border-outline-variant bg-surface-container-lowest p-4"
        >
            <Skeleton v-for="i in 6" :key="i" class="h-14 rounded-lg" />
        </div>

        <!-- Empty -->
        <div
            v-else-if="visibleClients.length === 0"
            class="flex flex-col items-center justify-center gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-10 text-center"
        >
            <Users class="size-10 text-on-surface-variant" />
            <div>
                <p class="font-headline-sm text-headline-sm">
                    {{ debouncedSearch ? 'No matching client' : 'No records' }}
                </p>
                <p class="font-body-sm text-body-sm text-on-surface-variant">
                    Try another search.
                </p>
            </div>
            <Link v-if="canEdit" href="/bookings/new">
                <span
                    class="rounded-lg border border-outline-variant px-3 py-1.5 font-body-sm text-body-sm font-medium hover:bg-surface-container-low"
                    >Register</span
                >
            </Link>
        </div>

        <!-- Directory table -->
        <section
            v-else
            class="overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest"
        >
            <div class="overflow-x-auto">
                <table class="w-full border-collapse text-left">
                    <thead>
                        <tr
                            class="border-b border-outline-variant bg-surface-container-low"
                        >
                            <th
                                class="px-4 py-3 font-label-caption text-label-caption text-on-surface-variant uppercase"
                            >
                                Tag
                            </th>
                            <th
                                class="px-4 py-3 font-label-caption text-label-caption text-on-surface-variant uppercase"
                            >
                                Client
                            </th>
                            <th
                                class="px-4 py-3 font-label-caption text-label-caption text-on-surface-variant uppercase"
                            >
                                Package
                            </th>
                            <th
                                class="min-w-[220px] px-4 py-3 font-label-caption text-label-caption text-on-surface-variant uppercase"
                            >
                                Progress
                            </th>
                            <th
                                class="px-4 py-3 font-label-caption text-label-caption text-on-surface-variant uppercase"
                            >
                                Remaining
                            </th>
                            <th
                                class="px-4 py-3 font-label-caption text-label-caption text-on-surface-variant uppercase"
                            >
                                Agent
                            </th>
                            <th
                                class="px-4 py-3 text-right font-label-caption text-label-caption text-on-surface-variant uppercase"
                            >
                                Actions
                            </th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-outline-variant/60">
                        <tr
                            v-for="client in displayedClients"
                            :key="client.id"
                            class="transition-colors hover:bg-surface-container-low/50"
                            :class="{
                                'bg-error-container/10':
                                    client.latest_booking &&
                                    !client.latest_booking.deposit_paid,
                            }"
                        >
                            <!-- Tag -->
                            <td class="px-4 py-3.5 align-middle">
                                <span
                                    v-if="client.latest_booking?.tag_number"
                                    class="inline-block rounded border border-outline-variant bg-surface-container-low px-2 py-0.5 font-label-tag text-label-tag text-on-surface"
                                >
                                    {{ client.latest_booking.tag_number }}
                                </span>
                                <span
                                    v-else-if="client.latest_booking"
                                    class="border-error/30 inline-block rounded border bg-error-container px-2 py-0.5 font-label-tag text-label-tag text-on-error-container"
                                >
                                    NO TAG ({{
                                        client.latest_booking
                                            .progress_percent ??
                                        percent(
                                            client.latest_booking.amount_paid,
                                            client.latest_booking.total_amount,
                                        )
                                    }}%)
                                </span>
                                <span
                                    v-else
                                    class="inline-block rounded border border-outline-variant bg-surface-container-low px-2 py-0.5 font-label-tag text-label-tag text-on-surface-variant"
                                >
                                    NO BOOKING
                                </span>
                            </td>

                            <!-- Client -->
                            <td class="px-4 py-3.5 align-middle">
                                <Link
                                    :href="`/clients/${client.id}`"
                                    class="font-headline-sm text-headline-sm text-on-surface hover:text-primary"
                                >
                                    {{ client.name }}
                                </Link>
                                <p
                                    class="font-body-sm text-body-sm text-on-surface-variant"
                                >
                                    {{ client.phone }}
                                </p>
                            </td>

                            <!-- Package -->
                            <td class="px-4 py-3.5 align-middle">
                                <template v-if="client.latest_booking">
                                    <span
                                        class="inline-flex items-center gap-1.5 rounded px-2 py-0.5 font-label-tag text-label-tag"
                                        :class="packageChip(client)"
                                    >
                                        <PackageIcon
                                            :code="
                                                client.latest_booking.package
                                                    .code
                                            "
                                            class="size-3"
                                        />
                                        {{ client.latest_booking.package.name }}
                                    </span>
                                    <p
                                        class="mt-1 font-body-sm text-body-sm text-on-surface-variant"
                                    >
                                        {{
                                            client.latest_booking
                                                .travellers_count
                                        }}
                                        Pax
                                    </p>
                                </template>
                                <span v-else class="text-on-surface-variant"
                                    >—</span
                                >
                            </td>

                            <!-- Progress -->
                            <td class="px-4 py-3.5 align-middle">
                                <template v-if="client.latest_booking">
                                    <div
                                        class="mb-1 flex items-center justify-between"
                                    >
                                        <span
                                            class="font-label-numeric text-label-numeric"
                                            :class="
                                                !client.latest_booking
                                                    .deposit_paid
                                                    ? 'text-error'
                                                    : client.latest_booking
                                                            .balance <= 0
                                                      ? 'text-primary'
                                                      : 'text-on-surface'
                                            "
                                        >
                                            {{
                                                percent(
                                                    client.latest_booking
                                                        .amount_paid,
                                                    client.latest_booking
                                                        .total_amount,
                                                )
                                            }}% Cleared
                                        </span>
                                        <span
                                            class="font-body-sm text-body-sm text-on-surface-variant"
                                        >
                                            {{
                                                formatNaira(
                                                    client.latest_booking
                                                        .amount_paid,
                                                    { compact: true },
                                                )
                                            }}
                                            /
                                            {{
                                                formatNaira(
                                                    client.latest_booking
                                                        .total_amount,
                                                    { compact: true },
                                                )
                                            }}
                                        </span>
                                    </div>
                                    <div
                                        class="h-2 w-full overflow-hidden rounded-full bg-surface-container"
                                    >
                                        <div
                                            class="h-full rounded-full"
                                            :class="
                                                !client.latest_booking
                                                    .deposit_paid
                                                    ? 'bg-error'
                                                    : 'bg-primary-container'
                                            "
                                            :style="{
                                                width: `${percent(client.latest_booking.amount_paid, client.latest_booking.total_amount)}%`,
                                            }"
                                        />
                                    </div>
                                </template>
                            </td>

                            <!-- Remaining -->
                            <td class="px-4 py-3.5 align-middle">
                                <template v-if="client.latest_booking">
                                    <p
                                        class="font-label-numeric text-label-numeric text-on-surface"
                                    >
                                        {{
                                            formatNaira(
                                                client.latest_booking.balance,
                                            )
                                        }}
                                    </p>
                                    <span
                                        v-if="
                                            client.latest_booking.balance <= 0
                                        "
                                        class="mt-1 inline-flex items-center gap-1.5 rounded-full bg-primary-fixed px-2 py-0.5 font-label-caption text-label-caption text-on-primary-fixed-variant"
                                    >
                                        <span
                                            class="size-1.5 rounded-full bg-on-primary-fixed-variant"
                                        />
                                        Paid
                                    </span>
                                    <span
                                        v-else-if="
                                            !client.latest_booking.deposit_paid
                                        "
                                        class="mt-1 inline-flex items-center gap-1.5 rounded-full bg-tertiary-fixed/60 px-2 py-0.5 font-label-caption text-label-caption text-on-tertiary-fixed-variant"
                                    >
                                        <span
                                            class="size-1.5 rounded-full bg-on-tertiary-fixed-variant"
                                        />
                                        Below floor
                                    </span>
                                    <span
                                        v-else
                                        class="mt-1 inline-flex items-center gap-1.5 rounded-full bg-tertiary-fixed/60 px-2 py-0.5 font-label-caption text-label-caption text-on-tertiary-fixed-variant"
                                    >
                                        <span
                                            class="size-1.5 rounded-full bg-on-tertiary-fixed-variant"
                                        />
                                        Partial
                                    </span>
                                </template>
                                <p
                                    v-else
                                    class="font-label-numeric text-label-numeric text-on-surface"
                                >
                                    {{ formatNaira(client.outstanding) }}
                                </p>
                            </td>

                            <!-- Agent -->
                            <td class="px-4 py-3.5 align-middle">
                                <template
                                    v-if="
                                        client.latest_booking?.staff ??
                                        client.staff
                                    "
                                >
                                    <p
                                        class="font-body-md text-body-md font-medium text-on-surface"
                                    >
                                        {{
                                            (
                                                client.latest_booking?.staff ??
                                                client.staff
                                            )?.name
                                        }}
                                    </p>
                                    <p
                                        class="font-label-tag text-label-tag text-on-surface-variant"
                                    >
                                        {{
                                            staffCode(
                                                (
                                                    client.latest_booking
                                                        ?.staff ?? client.staff
                                                )?.id,
                                            )
                                        }}
                                    </p>
                                </template>
                                <span
                                    v-else
                                    class="font-body-sm text-body-sm text-on-surface-variant"
                                    >Unassigned</span
                                >
                            </td>

                            <!-- Actions -->
                            <td class="px-4 py-3.5 text-right align-middle">
                                <div class="inline-flex items-center gap-1.5">
                                    <a
                                        :href="phoneHref(client.phone)"
                                        title="Call client"
                                        class="flex size-8 items-center justify-center rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface-variant transition-colors hover:border-primary hover:text-primary"
                                    >
                                        <Phone class="size-3.5" />
                                    </a>
                                    <a
                                        :href="buildReminderLink(client)"
                                        target="_blank"
                                        rel="noopener"
                                        title="WhatsApp reminder"
                                        class="flex size-8 items-center justify-center rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface-variant transition-colors hover:border-primary hover:text-primary"
                                    >
                                        <MessageCircle class="size-3.5" />
                                    </a>
                                    <Link
                                        v-if="
                                            client.latest_booking &&
                                            client.latest_booking.balance > 0 &&
                                            !['cancelled', 'refunded'].includes(
                                                client.latest_booking.status,
                                            )
                                        "
                                        :href="`/bookings/${client.latest_booking.id}/payment`"
                                        class="flex h-8 items-center gap-1 rounded-lg bg-primary-container px-2.5 font-body-sm text-body-sm font-medium text-on-primary transition-colors hover:bg-primary"
                                    >
                                        <Wallet class="size-3.5" />
                                        {{
                                            !client.latest_booking.deposit_paid
                                                ? 'Issue Tag'
                                                : 'Tranche'
                                        }}
                                    </Link>
                                    <Link
                                        :href="`/clients/${client.id}`"
                                        title="View record"
                                        class="flex h-8 items-center gap-1 rounded-lg border border-outline-variant bg-surface-container-lowest px-2.5 font-body-sm text-body-sm font-medium text-on-surface transition-colors hover:bg-surface-container-low"
                                    >
                                        <ArrowRight class="size-3.5" />
                                    </Link>
                                </div>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <!-- Expand / collapse -->
            <div
                v-if="hasMore"
                class="border-t border-outline-variant bg-surface-container-lowest px-4 py-2.5"
            >
                <ShowMoreButton
                    :expanded="expanded"
                    :count="visibleClients.length"
                    @toggle="toggle"
                />
            </div>

            <!-- Footer / pagination -->
            <div
                class="flex flex-wrap items-center justify-between gap-4 border-t border-outline-variant bg-surface-container-low px-4 py-3"
            >
                <p class="font-body-sm text-body-sm text-on-surface-variant">
                    {{ displayedClients.length }} of {{ total }}
                </p>
                <div class="flex items-center gap-2">
                    <button
                        type="button"
                        class="rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-1.5 font-body-sm text-body-sm text-on-surface-variant hover:bg-surface-container disabled:opacity-50"
                        :disabled="page <= 1"
                        @click="goToPage(page - 1)"
                    >
                        Prev
                    </button>
                    <button
                        v-for="p in pageNumbers"
                        :key="p"
                        type="button"
                        class="rounded-lg px-3 py-1.5 font-label-numeric text-label-numeric"
                        :class="
                            p === page
                                ? 'bg-primary-container text-on-primary'
                                : 'border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container'
                        "
                        @click="goToPage(p)"
                    >
                        {{ p }}
                    </button>
                    <button
                        type="button"
                        class="rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-1.5 font-body-sm text-body-sm text-on-surface hover:bg-surface-container disabled:opacity-50"
                        :disabled="page >= lastPage"
                        @click="goToPage(page + 1)"
                    >
                        Next
                    </button>
                </div>
            </div>
        </section>
    </div>
</template>
