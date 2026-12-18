<script setup lang="ts">
import { Link } from '@inertiajs/vue3';
import {
    BarChart3,
    BedDouble,
    Bell,
    Compass,
    FileSearch,
    LayoutDashboard,
    PlaneTakeoff,
    ScanLine,
    Settings,
    ShieldCheck,
    Ticket,
    UserPlus,
    Users,
} from '@lucide/vue';
import { computed } from 'vue';
import NavMain from '@/components/NavMain.vue';
import NavUser from '@/components/NavUser.vue';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { useCurrentUrl } from '@/composables/useCurrentUrl';
import { useRole } from '@/composables/useRole';
import { staffCode } from '@/lib/format';
import type { NavItem } from '@/types';

const { isManager, canEdit, canViewAudit, user } = useRole();
const { isCurrentUrl } = useCurrentUrl();

const mainNavItems = computed<NavItem[]>(() => {
    const items: NavItem[] = [
        {
            title: 'Dashboard',
            href: '/dashboard',
            icon: LayoutDashboard,
        },
        {
            title: 'Directory',
            href: '/clients',
            icon: Users,
        },
        {
            title: 'Bookings',
            href: '/bookings',
            icon: Ticket,
        },
        {
            title: 'Scan QR',
            href: '/scan',
            icon: ScanLine,
        },
        {
            title: 'Reports',
            href: '/reports',
            icon: BarChart3,
        },
    ];

    if (canEdit.value) {
        items.splice(1, 0, {
            title: 'Register',
            href: '/bookings/new',
            icon: UserPlus,
        });
    }

    return items;
});

const operationsNavItems = computed<NavItem[]>(() => {
    const items: NavItem[] = [
        {
            title: 'Packages',
            href: '/packages',
            icon: Compass,
        },
        {
            title: 'Partners',
            href: '/partners',
            icon: BedDouble,
        },
        {
            title: 'Reminders',
            href: '/reminders',
            icon: Bell,
        },
    ];

    if (isManager.value) {
        items.push({
            title: 'Staff',
            href: '/staff',
            icon: ShieldCheck,
        });
    }

    if (canViewAudit.value) {
        items.push({
            title: 'Audit',
            href: '/audit',
            icon: FileSearch,
        });
    }

    items.push({
        title: 'Settings',
        href: '/settings/agency',
        icon: Settings,
    });

    return items;
});
</script>

<template>
    <Sidebar collapsible="icon" variant="inset">
        <SidebarHeader>
            <SidebarMenu>
                <SidebarMenuItem>
                    <SidebarMenuButton size="lg" as-child>
                        <Link
                            href="/dashboard"
                            class="flex items-center gap-2.5"
                        >
                            <span
                                class="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-container text-on-primary"
                            >
                                <PlaneTakeoff class="size-4.5" />
                            </span>
                            <span
                                class="font-headline-md text-headline-md font-bold tracking-tight text-primary dark:text-inverse-primary"
                            >
                                Steadfast Tech
                            </span>
                        </Link>
                    </SidebarMenuButton>
                </SidebarMenuItem>
            </SidebarMenu>

            <div
                v-if="user"
                class="mx-2 flex items-center gap-3 rounded-lg border border-outline-variant/60 bg-surface-container-low p-2.5 group-data-[collapsible=icon]:hidden"
            >
                <span
                    class="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-container font-headline-sm text-headline-sm text-on-primary"
                >
                    {{
                        (user.name ?? '?')
                            .split(' ')
                            .map((part: string) => part[0])
                            .slice(0, 2)
                            .join('')
                    }}
                </span>
                <div class="min-w-0">
                    <p
                        class="truncate font-headline-sm text-headline-sm text-on-surface"
                    >
                        {{ user.name }}
                    </p>
                    <span
                        class="inline-block rounded border border-outline-variant bg-surface-container-lowest px-1.5 py-0.5 font-label-tag text-label-tag text-on-surface-variant"
                    >
                        {{ staffCode(user.id) }}
                    </span>
                </div>
            </div>
        </SidebarHeader>

        <SidebarContent>
            <NavMain :items="mainNavItems" />

            <SidebarGroup class="px-2 py-0">
                <SidebarMenu>
                    <SidebarMenuItem
                        v-for="item in operationsNavItems"
                        :key="item.title"
                    >
                        <SidebarMenuButton
                            as-child
                            :is-active="isCurrentUrl(item.href)"
                            :tooltip="item.title"
                            class="rounded-l-none rounded-r-lg border-l-2 border-transparent py-2.5 pl-3 font-body-md text-body-md text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface data-[active=true]:border-primary data-[active=true]:bg-surface-container-low data-[active=true]:font-bold data-[active=true]:text-primary"
                        >
                            <Link :href="item.href">
                                <component :is="item.icon" />
                                <span>{{ item.title }}</span>
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarGroup>
        </SidebarContent>

        <SidebarFooter class="gap-2">
            <Link
                v-if="canEdit"
                href="/bookings/new"
                class="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-primary-container font-headline-sm text-headline-sm text-on-primary transition-all duration-150 group-data-[collapsible=icon]:size-9 group-data-[collapsible=icon]:min-h-0 group-data-[collapsible=icon]:p-0 hover:bg-primary active:scale-[0.98]"
            >
                <UserPlus class="size-4.5" />
                <span class="group-data-[collapsible=icon]:hidden"
                    >New Booking</span
                >
            </Link>
            <NavUser />
        </SidebarFooter>
    </Sidebar>
    <slot />
</template>
