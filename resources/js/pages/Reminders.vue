<script setup lang="ts">
import { Head, Link } from '@inertiajs/vue3';
import {
    ArrowUpRight,
    Bell,
    CheckCircle2,
    MessageCircle,
    XCircle,
} from '@lucide/vue';
import { onMounted, ref, watch } from 'vue';
import { toast } from 'vue-sonner';
import StatusBadge from '@/components/steadfasttech/StatusBadge.vue';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import type { Reminder } from '@/types/steadfasttech';

defineOptions({
    layout: {
        breadcrumbs: [
            { title: 'Dashboard', href: '/dashboard' },
            { title: 'Reminders', href: '/reminders' },
        ],
    },
});

const status = ref('');
const channel = ref('');
const reminders = ref<Reminder[]>([]);
const page = ref(1);
const lastPage = ref(1);
const loading = ref(true);

async function fetchReminders(nextPage = 1, append = false) {
    if (!append) {
        loading.value = true;
    }
    try {
        const res = await api.reminders.list({
            status: status.value || undefined,
            channel: channel.value || undefined,
            page: nextPage,
        });
        reminders.value = append ? [...reminders.value, ...res.data] : res.data;
        page.value = res.meta?.current_page ?? nextPage;
        lastPage.value = res.meta?.last_page ?? 1;
    } finally {
        loading.value = false;
    }
}

watch([status, channel], () => {
    void fetchReminders(1, false);
});

onMounted(() => {
    void fetchReminders(1, false);
});

async function markStatus(id: number, next: 'sent' | 'failed') {
    try {
        await api.reminders.update(id, next);
        toast.success('Reminder status updated.');
        await fetchReminders(1, false);
    } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Update failed.');
    }
}
</script>

<template>
    <Head title="Balance Reminders" />

    <div class="mx-auto flex w-full max-w-5xl flex-col gap-5 p-4 md:p-6">
        <div>
            <p
                class="text-xs font-semibold tracking-wider text-muted-foreground uppercase"
            >
                Follow-up queue
            </p>
            <h1 class="text-2xl font-bold tracking-tight">Balance Reminders</h1>
            <p class="text-sm text-muted-foreground">
                WhatsApp &amp; SMS payment nudges logged from client ledgers.
            </p>
        </div>

        <div class="flex flex-wrap gap-4">
            <div class="flex flex-wrap gap-1.5">
                <button
                    v-for="s in [
                        { k: '', l: 'All' },
                        { k: 'queued', l: 'Queued' },
                        { k: 'sent', l: 'Sent' },
                        { k: 'failed', l: 'Failed' },
                    ]"
                    :key="s.k || 'all-s'"
                    type="button"
                    class="rounded-full border px-3 py-1 text-xs font-semibold"
                    :class="
                        status === s.k
                            ? 'border-[#0D1B2A] bg-[#0D1B2A] text-white'
                            : 'bg-card hover:bg-muted'
                    "
                    @click="status = s.k"
                >
                    {{ s.l }}
                </button>
            </div>
            <div class="flex flex-wrap gap-1.5">
                <button
                    v-for="c in [
                        { k: '', l: 'Any channel' },
                        { k: 'whatsapp', l: 'WhatsApp' },
                        { k: 'sms', l: 'SMS' },
                    ]"
                    :key="c.k || 'all-c'"
                    type="button"
                    class="rounded-full border px-3 py-1 text-xs font-semibold"
                    :class="
                        channel === c.k
                            ? 'border-emerald-700 bg-emerald-700 text-white'
                            : 'bg-card hover:bg-muted'
                    "
                    @click="channel = c.k"
                >
                    {{ c.l }}
                </button>
            </div>
        </div>

        <div v-if="loading" class="space-y-3">
            <Skeleton class="h-28 w-full rounded-xl" />
            <Skeleton class="h-28 w-full rounded-xl" />
        </div>

        <Card v-else-if="reminders.length === 0">
            <CardContent
                class="flex flex-col items-center gap-2 p-10 text-center"
            >
                <Bell class="size-8 text-muted-foreground" />
                <p class="font-semibold">No reminders match</p>
                <p class="text-sm text-muted-foreground">
                    Queue a reminder from any client record or booking detail
                    page.
                </p>
            </CardContent>
        </Card>

        <div v-else class="space-y-3">
            <Card v-for="r in reminders" :key="r.id">
                <CardContent class="space-y-3 p-4">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <p class="font-bold">{{ r.client.name }}</p>
                            <p class="text-xs text-muted-foreground">
                                {{ r.client.phone }}
                                <template v-if="r.booking?.tag_number">
                                    · {{ r.booking.tag_number }}
                                </template>
                                <template v-else-if="r.booking?.reference">
                                    · {{ r.booking.reference }}
                                </template>
                            </p>
                        </div>
                        <div class="flex items-center gap-2">
                            <span
                                class="rounded bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-white uppercase"
                            >
                                {{ r.channel }}
                            </span>
                            <StatusBadge :status="r.status" size="sm" />
                        </div>
                    </div>

                    <p class="text-sm text-muted-foreground">
                        {{ r.message }}
                    </p>

                    <div
                        class="flex flex-wrap items-center justify-between gap-2 border-t pt-3"
                    >
                        <span class="text-xs text-muted-foreground">
                            {{ formatDateTime(r.sent_at ?? r.created_at) }}
                            <template v-if="r.created_by">
                                · by {{ r.created_by.name }}
                            </template>
                        </span>
                        <div class="flex flex-wrap gap-2">
                            <a
                                v-if="r.share_url"
                                :href="r.share_url"
                                target="_blank"
                                rel="noopener"
                            >
                                <Button size="sm" variant="outline">
                                    <MessageCircle class="mr-1.5 size-3.5" />
                                    Open link
                                </Button>
                            </a>
                            <Button
                                v-if="r.status !== 'sent'"
                                size="sm"
                                class="bg-[#0E6B5C] text-white"
                                @click="markStatus(r.id, 'sent')"
                            >
                                <CheckCircle2 class="mr-1.5 size-3.5" />
                                Mark sent
                            </Button>
                            <Button
                                v-if="r.status === 'queued'"
                                size="sm"
                                variant="destructive"
                                @click="markStatus(r.id, 'failed')"
                            >
                                <XCircle class="mr-1.5 size-3.5" />
                                Failed
                            </Button>
                            <Link :href="`/clients/${r.client.id}`">
                                <Button size="sm" variant="ghost">
                                    Client
                                    <ArrowUpRight class="ml-1 size-3.5" />
                                </Button>
                            </Link>
                        </div>
                    </div>
                </CardContent>
            </Card>

            <div v-if="page < lastPage" class="flex justify-center">
                <Button
                    variant="outline"
                    @click="fetchReminders(page + 1, true)"
                >
                    Load more
                </Button>
            </div>
        </div>
    </div>
</template>
