<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import { FileSearch, ShieldAlert } from '@lucide/vue';
import { onMounted, ref, watch } from 'vue';
import ShowMoreButton from '@/components/ShowMoreButton.vue';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useRole } from '@/composables/useRole';
import { useShowMore } from '@/composables/useShowMore';
import { api } from '@/lib/api';
import { formatDateTime, roleLabel } from '@/lib/format';
import type { AuditLog } from '@/types/steadfasttech';

defineOptions({
    layout: {
        breadcrumbs: [
            { title: 'Dashboard', href: '/dashboard' },
            { title: 'Audit Trail', href: '/audit' },
        ],
    },
});

const { canViewAudit } = useRole();

const action = ref('');
const logs = ref<AuditLog[]>([]);
const page = ref(1);
const lastPage = ref(1);
const loading = ref(true);

const {
    visibleItems: visibleLogs,
    expanded,
    hasMore,
    toggle,
} = useShowMore(logs, 6);

const actionFilters = [
    { key: '', label: 'All events' },
    { key: 'payment.recorded', label: 'Payments' },
    { key: 'booking.created', label: 'Bookings' },
    { key: 'client.created', label: 'Clients' },
    { key: 'travel.updated', label: 'Travel' },
    { key: 'staff.updated', label: 'Staff' },
];

async function fetchLogs(nextPage = 1, append = false) {
    if (!canViewAudit.value) {
        loading.value = false;
        return;
    }
    if (!append) {
        loading.value = true;
    }
    try {
        const res = await api.auditLogs({
            action: action.value || undefined,
            page: nextPage,
        });
        logs.value = append ? [...logs.value, ...res.data] : res.data;
        page.value = res.meta?.current_page ?? nextPage;
        lastPage.value = res.meta?.last_page ?? 1;
    } finally {
        loading.value = false;
    }
}

watch(action, () => {
    void fetchLogs(1, false);
});

onMounted(() => {
    void fetchLogs(1, false);
});
</script>

<template>
    <Head title="Audit Trail" />

    <div class="mx-auto flex w-full max-w-5xl flex-col gap-5 p-4 md:p-6">
        <div
            v-if="!canViewAudit"
            class="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900"
        >
            <ShieldAlert class="mt-0.5 size-5 shrink-0" />
            <div>
                <p class="font-semibold">Restricted access</p>
                <p class="text-xs">
                    Audit logs are accessible to managers and accountants only.
                </p>
            </div>
        </div>

        <template v-else>
            <div>
                <p
                    class="text-xs font-semibold tracking-wider text-muted-foreground uppercase"
                >
                    Compliance ledger
                </p>
                <h1 class="text-2xl font-bold tracking-tight">Audit Trail</h1>
                <p class="text-sm text-muted-foreground">
                    Immutable record of every operational and financial action.
                </p>
            </div>

            <div class="flex flex-wrap gap-2">
                <button
                    v-for="f in actionFilters"
                    :key="f.key || 'all'"
                    type="button"
                    class="rounded-full border px-3 py-1 text-xs font-semibold"
                    :class="
                        action === f.key
                            ? 'border-[#0D1B2A] bg-[#0D1B2A] text-white'
                            : 'bg-card hover:bg-muted'
                    "
                    @click="action = f.key"
                >
                    {{ f.label }}
                </button>
            </div>

            <div v-if="loading" class="space-y-3">
                <Skeleton class="h-20 w-full rounded-xl" />
                <Skeleton class="h-20 w-full rounded-xl" />
            </div>

            <Card v-else-if="logs.length === 0">
                <CardContent
                    class="flex flex-col items-center gap-2 p-10 text-center"
                >
                    <FileSearch class="size-8 text-muted-foreground" />
                    <p class="font-semibold">No audit events</p>
                </CardContent>
            </Card>

            <div v-else class="space-y-2.5">
                <Card v-for="entry in visibleLogs" :key="entry.id">
                    <CardContent class="space-y-1.5 p-4">
                        <div class="flex items-center justify-between gap-2">
                            <span
                                class="rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white"
                            >
                                {{ entry.action }}
                            </span>
                            <span class="text-xs text-muted-foreground">
                                {{ formatDateTime(entry.created_at) }}
                            </span>
                        </div>
                        <p class="text-sm font-semibold">
                            {{ entry.description }}
                        </p>
                        <p class="text-xs text-muted-foreground">
                            {{
                                entry.user
                                    ? `${entry.user.name} (${roleLabel(entry.user.role ?? 'agent')})`
                                    : 'System'
                            }}
                            <template v-if="entry.ip_address">
                                · {{ entry.ip_address }}
                            </template>
                        </p>
                    </CardContent>
                </Card>

                <ShowMoreButton
                    v-if="hasMore"
                    :expanded="expanded"
                    :count="logs.length"
                    @toggle="toggle"
                />

                <div v-if="page < lastPage" class="flex justify-center pt-2">
                    <Button
                        variant="outline"
                        @click="fetchLogs(page + 1, true)"
                    >
                        Load older events
                    </Button>
                </div>
            </div>
        </template>
    </div>
</template>
