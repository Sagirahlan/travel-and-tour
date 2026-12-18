<script setup lang="ts">
import { Link, router } from '@inertiajs/vue3';
import { Moon, Search, Sun } from '@lucide/vue';
import { ref } from 'vue';
import Breadcrumbs from '@/components/Breadcrumbs.vue';
import NotificationsBell from '@/components/NotificationsBell.vue';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { useAppearance } from '@/composables/useAppearance';
import { useRole } from '@/composables/useRole';
import { roleLabel, staffCode } from '@/lib/format';
import type { BreadcrumbItem } from '@/types';

withDefaults(
    defineProps<{
        breadcrumbs?: BreadcrumbItem[];
    }>(),
    {
        breadcrumbs: () => [],
    },
);

const { user, role } = useRole();
const { resolvedAppearance, updateAppearance } = useAppearance();

const search = ref('');

function toggleAppearance() {
    updateAppearance(resolvedAppearance.value === 'dark' ? 'light' : 'dark');
}

function submitSearch() {
    const query = search.value.trim();
    router.get('/clients', query ? { search: query } : {}, {
        preserveState: false,
    });
}

const initials = (name: string | undefined): string =>
    (name ?? '?')
        .split(' ')
        .map((part) => part[0])
        .slice(0, 2)
        .join('');
</script>

<template>
    <header
        class="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-outline-variant/60 bg-surface-container-lowest px-4 transition-[width,height] ease-linear md:px-6 print:hidden"
    >
        <div class="flex min-w-0 items-center gap-2">
            <SidebarTrigger class="-ml-1" />
            <template v-if="breadcrumbs && breadcrumbs.length > 0">
                <Breadcrumbs :breadcrumbs="breadcrumbs" />
            </template>
        </div>

        <div class="flex items-center gap-2 md:gap-3">
            <form
                class="relative hidden w-72 lg:block"
                @submit.prevent="submitSearch"
            >
                <Search
                    class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-on-surface-variant"
                />
                <input
                    v-model="search"
                    type="search"
                    placeholder="Search…"
                    class="h-9 w-full rounded-lg border border-outline-variant bg-surface-container-low pr-3 pl-9 font-body-sm text-body-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary-container focus:ring-1 focus:ring-primary-container focus:outline-none"
                />
            </form>

            <button
                type="button"
                class="flex size-9 items-center justify-center rounded-lg text-on-surface-variant transition hover:bg-surface-container-low hover:text-on-surface"
                :title="
                    resolvedAppearance === 'dark'
                        ? 'Switch to light mode'
                        : 'Switch to dark mode'
                "
                @click="toggleAppearance"
            >
                <Sun v-if="resolvedAppearance === 'dark'" class="size-5" />
                <Moon v-else class="size-5" />
            </button>

            <span
                v-if="user"
                class="hidden items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-low px-3 py-1 font-label-tag text-label-tag text-on-surface-variant sm:inline-flex"
            >
                {{ roleLabel(role) }} · {{ staffCode(user.id) }}
            </span>

            <NotificationsBell />

            <div class="mx-1 h-6 w-px bg-outline-variant/60" />

            <Link
                v-if="user"
                href="/settings/profile"
                class="flex items-center gap-2"
            >
                <span
                    class="flex size-8 items-center justify-center rounded-full bg-primary-container font-label-tag text-label-tag text-on-primary"
                >
                    {{ initials(user.name) }}
                </span>
                <span
                    class="hidden font-body-md text-body-md font-medium text-on-surface lg:inline"
                    >{{ user.name }}</span
                >
            </Link>
        </div>
    </header>
</template>
