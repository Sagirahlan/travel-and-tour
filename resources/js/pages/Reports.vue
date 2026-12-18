<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import {
    Banknote,
    CalendarClock,
    Layers,
    RotateCcw,
    TrendingUp,
    Users,
    Wallet,
} from '@lucide/vue';
import { computed, onMounted, ref, watch } from 'vue';
import PackageIcon from '@/components/steadfasttech/PackageIcon.vue';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import {
    addDaysISO,
    formatNaira,
    percent,
    roleLabel,
    startOfMonthISO,
    todayISO,
} from '@/lib/format';
import type { ReportData } from '@/types/steadfasttech';

defineOptions({
    layout: {
        breadcrumbs: [
            { title: 'Dashboard', href: '/dashboard' },
            { title: 'Reports', href: '/reports' },
        ],
    },
});

type RangeKey = 'ytd' | 'month' | '30d' | '90d' | 'custom';

const rangeKey = ref<RangeKey>('ytd');
const from = ref(`${new Date().getFullYear()}-01-01`);
const to = ref(`${new Date().getFullYear()}-12-31`);
const loading = ref(true);
const error = ref<string | null>(null);
const report = ref<ReportData | null>(null);

const rangeOptions: { key: Exclude<RangeKey, 'custom'>; label: string }[] = [
    { key: 'ytd', label: 'Year to date' },
    { key: 'month', label: 'This month' },
    { key: '30d', label: 'Last 30 days' },
    { key: '90d', label: 'Last 90 days' },
];

function applyPreset(key: Exclude<RangeKey, 'custom'>) {
    rangeKey.value = key;
    const today = todayISO();
    if (key === 'month') {
        from.value = startOfMonthISO();
        to.value = today;
    } else if (key === '30d') {
        from.value = addDaysISO(-30);
        to.value = today;
    } else if (key === '90d') {
        from.value = addDaysISO(-90);
        to.value = today;
    } else {
        const year = new Date().getFullYear();
        from.value = `${year}-01-01`;
        to.value = `${year}-12-31`;
    }
}

async function loadReports() {
    loading.value = true;
    error.value = null;
    try {
        report.value = await api.reports({ from: from.value, to: to.value });
    } catch (err) {
        error.value =
            err instanceof Error ? err.message : 'Unable to load reports.';
    } finally {
        loading.value = false;
    }
}

watch([from, to], () => {
    void loadReports();
});

onMounted(() => {
    void loadReports();
});

const summary = computed(() => report.value?.summary ?? null);
const maxMonthly = computed(() =>
    Math.max(1, ...(report.value?.monthly ?? []).map((m) => m.collected)),
);
</script>

<template>
    <Head title="Ledger Reports & Analytics" />

    <div class="mx-auto flex w-full max-w-7xl flex-col gap-6 p-4 md:p-6">
        <div
            class="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"
        >
            <div>
                <p
                    class="text-xs font-semibold tracking-wider text-muted-foreground uppercase"
                >
                    Agency analytics
                </p>
                <h1 class="text-2xl font-bold tracking-tight">
                    Ledger Reports
                </h1>
                <p class="text-sm text-muted-foreground">
                    Collections, package revenue, and desk agent leaderboard.
                </p>
            </div>

            <div class="flex flex-wrap items-center gap-2">
                <Input
                    v-model="from"
                    type="date"
                    class="w-36"
                    @change="rangeKey = 'custom'"
                />
                <span class="text-xs text-muted-foreground">to</span>
                <Input
                    v-model="to"
                    type="date"
                    class="w-36"
                    @change="rangeKey = 'custom'"
                />
            </div>
        </div>

        <div class="flex flex-wrap gap-2">
            <button
                v-for="opt in rangeOptions"
                :key="opt.key"
                type="button"
                class="rounded-full border px-3 py-1 text-xs font-semibold transition"
                :class="
                    rangeKey === opt.key
                        ? 'border-[#0D1B2A] bg-[#0D1B2A] text-white'
                        : 'bg-card hover:bg-muted'
                "
                @click="applyPreset(opt.key)"
            >
                {{ opt.label }}
            </button>
        </div>

        <div
            v-if="error"
            class="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800"
        >
            <p class="font-semibold">{{ error }}</p>
            <Button class="mt-3" size="sm" variant="outline" @click="loadReports">
                Retry
            </Button>
        </div>

        <template v-else-if="loading || !report || !summary">
            <Skeleton class="h-36 w-full rounded-2xl" />
            <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Skeleton class="h-24 rounded-xl" />
                <Skeleton class="h-24 rounded-xl" />
                <Skeleton class="h-24 rounded-xl" />
                <Skeleton class="h-24 rounded-xl" />
            </div>
        </template>

        <template v-else>
            <div class="rounded-2xl bg-[#0D1B2A] p-6 text-white">
                <div class="flex items-start justify-between gap-4">
                    <div>
                        <p
                            class="text-[11px] font-semibold tracking-wider text-white/60 uppercase"
                        >
                            Total collected ({{ from }} → {{ to }})
                        </p>
                        <p class="mt-1 text-3xl font-bold">
                            {{ formatNaira(summary.collected) }}
                        </p>
                        <p class="mt-1 text-xs text-white/70">
                            {{
                                percent(summary.collected, summary.contracted)
                            }}% of
                            {{
                                formatNaira(summary.contracted, {
                                    compact: true,
                                })
                            }}
                            contracted across {{ summary.bookings }} bookings
                        </p>
                    </div>
                    <div
                        class="flex size-10 items-center justify-center rounded-xl bg-white/10 text-[#C9A227]"
                    >
                        <TrendingUp class="size-5" />
                    </div>
                </div>
                <div
                    class="mt-4 h-2 w-full overflow-hidden rounded-full bg-white/15"
                >
                    <div
                        class="h-full rounded-full bg-[#C9A227]"
                        :style="{
                            width: `${percent(summary.collected, summary.contracted)}%`,
                        }"
                    />
                </div>
            </div>

            <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card>
                    <CardContent class="p-4">
                        <div class="flex justify-between text-xs text-muted-foreground">
                            <span>Initial deposits</span>
                            <Banknote class="size-4 text-emerald-600" />
                        </div>
                        <p class="mt-2 text-2xl font-bold">
                            {{ formatNaira(summary.deposits, { compact: true }) }}
                        </p>
                    </CardContent>
                </Card>
                <Card>
                    <CardContent class="p-4">
                        <div class="flex justify-between text-xs text-muted-foreground">
                            <span>Instalments</span>
                            <Wallet class="size-4 text-amber-600" />
                        </div>
                        <p class="mt-2 text-2xl font-bold">
                            {{
                                formatNaira(summary.instalments, {
                                    compact: true,
                                })
                            }}
                        </p>
                    </CardContent>
                </Card>
                <Card>
                    <CardContent class="p-4">
                        <div class="flex justify-between text-xs text-muted-foreground">
                            <span>Outstanding</span>
                            <CalendarClock class="size-4 text-rose-600" />
                        </div>
                        <p class="mt-2 text-2xl font-bold text-rose-700">
                            {{
                                formatNaira(summary.outstanding, {
                                    compact: true,
                                })
                            }}
                        </p>
                    </CardContent>
                </Card>
                <Card>
                    <CardContent class="p-4">
                        <div class="flex justify-between text-xs text-muted-foreground">
                            <span>Travellers</span>
                            <Users class="size-4" />
                        </div>
                        <p class="mt-2 text-2xl font-bold">
                            {{ summary.travellers }}
                        </p>
                        <p class="text-xs text-emerald-700">
                            {{ summary.clients }} new clients
                        </p>
                    </CardContent>
                </Card>
            </div>

            <div
                v-if="summary.refunds > 0"
                class="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
            >
                <RotateCcw class="size-4" />
                <span>
                    Refunds issued in selected range:
                    <strong>{{ formatNaira(summary.refunds) }}</strong>
                </span>
            </div>

            <!-- Monthly Cash Flow -->
            <Card>
                <CardContent class="space-y-4 p-5">
                    <h2 class="text-base font-bold">Monthly collections</h2>
                    <p
                        v-if="!report.monthly.length"
                        class="text-sm text-muted-foreground"
                    >
                        No collection entries in this window.
                    </p>
                    <div
                        v-else
                        class="flex h-48 items-end justify-between gap-3 pt-4"
                    >
                        <div
                            v-for="m in report.monthly"
                            :key="m.month"
                            class="flex h-full flex-1 flex-col items-center justify-end gap-1.5"
                        >
                            <span class="text-[11px] font-semibold">
                                {{
                                    formatNaira(m.collected, { compact: true })
                                }}
                            </span>
                            <div
                                class="flex w-full max-w-10 flex-1 items-end overflow-hidden rounded-md bg-muted"
                            >
                                <div
                                    class="w-full rounded-md bg-emerald-600 transition-all"
                                    :style="{
                                        height: `${Math.max(8, Math.round((m.collected / maxMonthly) * 100))}%`,
                                    }"
                                />
                            </div>
                            <span class="text-xs font-medium text-muted-foreground">
                                {{ m.label }}
                            </span>
                        </div>
                    </div>
                </CardContent>
            </Card>

            <div class="grid gap-6 lg:grid-cols-2">
                <!-- Package Breakdown -->
                <Card>
                    <CardContent class="space-y-4 p-5">
                        <h2 class="text-base font-bold">
                            By travel package ({{ report.by_package.length }})
                        </h2>
                        <div
                            v-if="!report.by_package.length"
                            class="flex flex-col items-center gap-2 py-8 text-center text-sm text-muted-foreground"
                        >
                            <Layers class="size-8" />
                            <span>No package activity in this period.</span>
                        </div>
                        <div v-else class="space-y-4">
                            <div
                                v-for="row in report.by_package"
                                :key="row.package.id"
                                class="space-y-1.5 rounded-xl border p-3.5"
                            >
                                <div class="flex items-center justify-between">
                                    <div class="flex items-center gap-2.5">
                                        <PackageIcon
                                            :code="row.package.code"
                                            class="size-5 text-emerald-700"
                                        />
                                        <div>
                                            <p class="text-sm font-bold">
                                                {{ row.package.name }}
                                            </p>
                                            <p class="text-xs text-muted-foreground">
                                                {{ row.bookings }} bookings ·
                                                {{ row.travellers }} travellers
                                            </p>
                                        </div>
                                    </div>
                                    <span
                                        class="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800"
                                    >
                                        {{
                                            percent(
                                                row.collected,
                                                row.contracted,
                                            )
                                        }}%
                                    </span>
                                </div>
                                <div
                                    class="h-1.5 w-full overflow-hidden rounded-full bg-muted"
                                >
                                    <div
                                        class="h-full rounded-full bg-emerald-600"
                                        :style="{
                                            width: `${percent(row.collected, row.contracted)}%`,
                                        }"
                                    />
                                </div>
                                <div
                                    class="flex justify-between text-xs text-muted-foreground"
                                >
                                    <span>
                                        Collected
                                        {{
                                            formatNaira(row.collected, {
                                                compact: true,
                                            })
                                        }}
                                    </span>
                                    <span>
                                        Due
                                        {{
                                            formatNaira(row.outstanding, {
                                                compact: true,
                                            })
                                        }}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <!-- Staff Leaderboard -->
                <Card>
                    <CardContent class="space-y-3 p-5">
                        <h2 class="text-base font-bold">
                            Desk agent collections
                        </h2>
                        <div class="divide-y">
                            <div
                                v-for="row in report.by_staff"
                                :key="row.staff.id"
                                class="flex items-center justify-between gap-3 py-3"
                            >
                                <div>
                                    <p class="text-sm font-bold">
                                        {{ row.staff.name }}
                                    </p>
                                    <p class="text-xs text-muted-foreground">
                                        {{ roleLabel(row.staff.role ?? 'agent') }}
                                        · {{ row.bookings }} bookings ·
                                        {{ row.payments }} payments
                                    </p>
                                </div>
                                <p class="font-bold text-emerald-700">
                                    {{
                                        formatNaira(row.collected, {
                                            compact: true,
                                        })
                                    }}
                                </p>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </template>
    </div>
</template>
