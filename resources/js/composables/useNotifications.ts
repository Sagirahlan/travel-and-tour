import { router, usePage } from '@inertiajs/vue3';
import { computed, reactive } from 'vue';
import { toast } from 'vue-sonner';
import * as notificationRoutes from '@/routes/notifications';

type NotificationItem = {
    id: string;
    title: string;
    body: string;
    type: string;
    read_at: string | null;
    created_at: string | null;
};

const state = reactive<{ list: NotificationItem[]; unreadCount: number }>({
    list: [],
    unreadCount: 0,
});

let subscribed = false;

export function useNotifications() {
    const page = usePage();
    const auth = computed(() => page.props.auth);
    const shared = computed(() => page.props.notifications as
        | { unreadCount: number; recent: NotificationItem[] }
        | undefined);

    const hydrate = () => {
        if (shared.value && state.list.length === 0) {
            state.list = [...shared.value.recent];
            state.unreadCount = shared.value.unreadCount;
        }
    };

    const listen = () => {
        hydrate();
        const userId = auth.value?.user?.id as number | undefined;
        if (!userId || subscribed || typeof window === 'undefined' || !window.Echo) {
            return;
        }
        subscribed = true;
        const channel = window.Echo.private(
            `App.Models.User.${userId}`,
        ) as {
            notification: (
                cb: (notification: {
                    id?: string;
                    title?: string;
                    body?: string;
                    type?: string;
                }) => void,
            ) => void;
        };
        channel.notification(
            (notification: { id?: string; title?: string; body?: string; type?: string }) => {
                state.list.unshift({
                    id: notification.id ?? crypto.randomUUID(),
                    title: notification.title ?? 'Notification',
                    body: notification.body ?? '',
                    type: notification.type ?? 'general',
                    read_at: null,
                    created_at: new Date().toISOString(),
                });
                state.list = state.list.slice(0, 20);
                state.unreadCount += 1;
                toast(notification.title ?? 'Notification', {
                    description: notification.body ?? '',
                });
            },
        );
    };

    const markAllRead = () => {
        state.unreadCount = 0;
        state.list = state.list.map((n) => ({
            ...n,
            read_at: n.read_at ?? new Date().toISOString(),
        }));
        router.post(notificationRoutes.readAll.url(), {}, { preserveScroll: true });
    };

    const markRead = (id: string) => {
        const index = state.list.findIndex((n) => n.id === id);
        if (index !== -1 && !state.list[index].read_at) {
            state.list[index] = { ...state.list[index], read_at: new Date().toISOString() };
            state.unreadCount = Math.max(0, state.unreadCount - 1);
        }
        router.post(
            notificationRoutes.read.url({ id }),
            {},
            { preserveScroll: true },
        );
    };

    return {
        list: computed(() => state.list),
        unreadCount: computed(() => state.unreadCount),
        listen,
        markAllRead,
        markRead,
    };
}
