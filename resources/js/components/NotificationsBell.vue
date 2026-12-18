<script setup lang="ts">
import { usePage } from '@inertiajs/vue3';
import { Bell, BellOff } from '@lucide/vue';
import { onMounted } from 'vue';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useNotifications } from '@/composables/useNotifications';

const page = usePage();
const { list, unreadCount, listen, markAllRead, markRead } = useNotifications();

const timeAgo = (iso: string | null): string => {
    if (!iso) return '';
    const seconds = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
    if (seconds < 60) return 'just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return minutes + 'm ago';
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return hours + 'h ago';
    return Math.floor(hours / 24) + 'd ago';
};

onMounted(() => {
    if (page.props.auth?.user) {
        listen();
    }
});
</script>

<template>
    <DropdownMenu v-if="page.props.auth?.user">
        <DropdownMenuTrigger :as-child="true">
            <Button
                variant="ghost"
                size="icon"
                class="relative h-9 w-9 cursor-pointer"
            >
                <Bell class="size-5 opacity-80 hover:opacity-100" />
                <span
                    v-if="unreadCount > 0"
                    class="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold text-white"
                >
                    {{ unreadCount > 9 ? '9+' : unreadCount }}
                </span>
                <span class="sr-only">Notifications</span>
            </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" class="w-80 p-0">
            <div
                class="flex items-center justify-between border-b px-3 py-2"
            >
                <span class="text-sm font-semibold">Notifications</span>
                <button
                    v-if="unreadCount > 0"
                    class="text-xs text-muted-foreground hover:text-foreground"
                    @click.stop="markAllRead"
                >
                    Mark all read
                </button>
            </div>
            <div class="max-h-80 overflow-y-auto">
                <template v-if="list.length > 0">
                    <button
                        v-for="item in list"
                        :key="item.id"
                        class="flex w-full flex-col gap-0.5 border-b px-3 py-2.5 text-left transition hover:bg-accent"
                        :class="item.read_at ? 'opacity-60' : 'bg-muted/40'"
                        @click.stop="markRead(item.id)"
                    >
                        <span class="flex w-full items-center justify-between gap-2">
                            <span class="text-sm font-medium">{{
                                item.title
                            }}</span>
                            <span
                                v-if="!item.read_at"
                                class="h-2 w-2 shrink-0 rounded-full bg-emerald-500"
                            />
                        </span>
                        <span class="text-xs text-muted-foreground">{{
                            item.body
                        }}</span>
                        <span
                            class="text-[10px] text-muted-foreground"
                            >{{ timeAgo(item.created_at) }}</span
                        >
                    </button>
                </template>
                <div
                    v-else
                    class="flex flex-col items-center gap-2 py-8 text-muted-foreground"
                >
                    <BellOff class="size-6" />
                    <span class="text-sm">No notifications yet</span>
                </div>
            </div>
        </DropdownMenuContent>
    </DropdownMenu>
</template>
