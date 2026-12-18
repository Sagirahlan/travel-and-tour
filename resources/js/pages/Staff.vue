<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import { BadgeCheck, Edit3, ShieldAlert, UserPlus } from '@lucide/vue';
import { onMounted, ref } from 'vue';
import { toast } from 'vue-sonner';
import ShowMoreButton from '@/components/ShowMoreButton.vue';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useRole } from '@/composables/useRole';
import { useShowMore } from '@/composables/useShowMore';
import { ApiError, api } from '@/lib/api';
import { formatDateTime, roleLabel, staffCode } from '@/lib/format';
import type { StaffMember, StaffRole } from '@/types/steadfasttech';

defineOptions({
    layout: {
        breadcrumbs: [
            { title: 'Dashboard', href: '/dashboard' },
            { title: 'Staff Directory', href: '/staff' },
        ],
    },
});

const { isManager } = useRole();

const loading = ref(true);
const staff = ref<StaffMember[]>([]);
const roles: StaffRole[] = ['manager', 'agent', 'accountant'];

const {
    visibleItems: visibleStaff,
    expanded,
    hasMore,
    toggle,
} = useShowMore(staff, 4);

const createOpen = ref(false);
const creating = ref(false);
const createError = ref<string | null>(null);
const newForm = ref({
    name: '',
    email: '',
    phone: '',
    role: 'agent' as StaffRole,
    password: '',
});

const editing = ref<StaffMember | null>(null);
const saving = ref(false);
const editError = ref<string | null>(null);
const editForm = ref({
    name: '',
    phone: '',
    role: 'agent' as StaffRole,
    is_active: true,
});

async function loadStaff() {
    if (!isManager.value) {
        loading.value = false;
        return;
    }
    loading.value = true;
    try {
        staff.value = await api.staff.list();
    } finally {
        loading.value = false;
    }
}

onMounted(() => {
    void loadStaff();
});

async function createStaff() {
    creating.value = true;
    createError.value = null;
    try {
        await api.staff.create({
            name: newForm.value.name.trim(),
            email: newForm.value.email.trim().toLowerCase(),
            phone: newForm.value.phone.trim() || null,
            role: newForm.value.role,
            password: newForm.value.password,
        });
        createOpen.value = false;
        newForm.value = {
            name: '',
            email: '',
            phone: '',
            role: 'agent',
            password: '',
        };
        toast.success('Staff account created.');
        await loadStaff();
    } catch (err) {
        const apiErr = err as ApiError;
        createError.value =
            apiErr.firstError?.() ?? apiErr.message ?? 'Create failed.';
    } finally {
        creating.value = false;
    }
}

function openEdit(member: StaffMember) {
    editing.value = member;
    editForm.value = {
        name: member.name,
        phone: member.phone ?? '',
        role: member.role,
        is_active: member.is_active,
    };
    editError.value = null;
}

async function saveEdit() {
    if (!editing.value) {
        return;
    }
    saving.value = true;
    editError.value = null;
    try {
        await api.staff.update(editing.value.id, {
            name: editForm.value.name.trim(),
            phone: editForm.value.phone.trim() || null,
            role: editForm.value.role,
            is_active: editForm.value.is_active,
        });
        editing.value = null;
        toast.success('Staff account updated.');
        await loadStaff();
    } catch (err) {
        const apiErr = err as ApiError;
        editError.value =
            apiErr.firstError?.() ?? apiErr.message ?? 'Update failed.';
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <Head title="Staff Directory" />

    <div class="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 md:p-6">
        <div
            v-if="!isManager"
            class="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900"
        >
            <ShieldAlert class="mt-0.5 size-5 shrink-0" />
            <div>
                <p class="font-semibold">Manager access required</p>
                <p class="text-xs">
                    Only agency managers can view, invite, or update staff
                    accounts.
                </p>
            </div>
        </div>

        <template v-else>
            <div
                class="flex flex-col justify-between gap-4 sm:flex-row sm:items-center"
            >
                <div>
                    <p
                        class="text-xs font-semibold tracking-wider text-muted-foreground uppercase"
                    >
                        Team &amp; roles
                    </p>
                    <h1 class="text-2xl font-bold tracking-tight">
                        Staff Directory
                    </h1>
                    <p class="text-sm text-muted-foreground">
                        Manage desk agents, accountants, and managers.
                    </p>
                </div>
                <Button
                    class="bg-[#0E6B5C] text-white hover:bg-[#0A4C42]"
                    @click="createOpen = true"
                >
                    <UserPlus class="mr-1.5 size-4" />
                    Invite staff member
                </Button>
            </div>

            <div v-if="loading" class="grid gap-4 md:grid-cols-2">
                <Skeleton class="h-28 rounded-xl" />
                <Skeleton class="h-28 rounded-xl" />
            </div>

            <div v-else class="grid gap-4 md:grid-cols-2">
                <Card
                    v-for="member in visibleStaff"
                    :key="member.id"
                    class="cursor-pointer transition hover:border-emerald-500/40"
                    @click="openEdit(member)"
                >
                    <CardContent class="space-y-3 p-5">
                        <div class="flex items-start justify-between gap-2">
                            <div>
                                <div class="flex items-center gap-2">
                                    <h2 class="font-bold">{{ member.name }}</h2>
                                    <span
                                        class="rounded-full px-2 py-0.5 text-[11px] font-semibold"
                                        :class="
                                            member.is_active
                                                ? 'bg-emerald-100 text-emerald-800'
                                                : 'bg-rose-100 text-rose-800'
                                        "
                                    >
                                        {{
                                            member.is_active
                                                ? 'Active'
                                                : 'Suspended'
                                        }}
                                    </span>
                                </div>
                                <p class="text-xs text-muted-foreground">
                                    {{ member.email }}
                                    <template v-if="member.phone">
                                        · {{ member.phone }}
                                    </template>
                                </p>
                            </div>
                            <Edit3 class="size-4 text-muted-foreground" />
                        </div>

                        <div
                            class="flex items-center justify-between text-xs text-muted-foreground"
                        >
                            <span
                                class="rounded bg-slate-900 px-2 py-0.5 font-semibold text-white"
                            >
                                {{ roleLabel(member.role) }} ·
                                {{ staffCode(member.id) }}
                            </span>
                            <span>
                                {{
                                    member.last_login_at
                                        ? `Last login ${formatDateTime(member.last_login_at)}`
                                        : 'Never signed in'
                                }}
                            </span>
                        </div>
                    </CardContent>
                </Card>
            </div>

            <ShowMoreButton
                v-if="hasMore"
                :expanded="expanded"
                :count="staff.length"
                @toggle="toggle"
            />
        </template>

        <Dialog v-model:open="createOpen">
            <DialogContent class="max-w-md">
                <DialogHeader>
                    <DialogTitle>Add staff member</DialogTitle>
                    <DialogDescription>
                        Creates an active Steadfast Tech login.
                    </DialogDescription>
                </DialogHeader>
                <div class="space-y-3 py-2">
                    <p
                        v-if="createError"
                        class="rounded bg-rose-50 p-2 text-xs text-rose-700"
                    >
                        {{ createError }}
                    </p>
                    <div class="grid gap-1">
                        <Label>Full name *</Label>
                        <Input v-model="newForm.name" />
                    </div>
                    <div class="grid gap-1">
                        <Label>Work email *</Label>
                        <Input v-model="newForm.email" type="email" />
                    </div>
                    <div class="grid gap-1">
                        <Label>Phone</Label>
                        <Input
                            v-model="newForm.phone"
                            placeholder="+234 803 000 0000"
                        />
                    </div>
                    <div class="space-y-1">
                        <Label>Role</Label>
                        <div class="flex gap-2">
                            <button
                                v-for="r in roles"
                                :key="r"
                                type="button"
                                class="rounded-full border px-3 py-1 text-xs font-semibold"
                                :class="
                                    newForm.role === r
                                        ? 'border-[#0D1B2A] bg-[#0D1B2A] text-white'
                                        : 'border-border'
                                "
                                @click="newForm.role = r"
                            >
                                {{ roleLabel(r) }}
                            </button>
                        </div>
                    </div>
                    <div class="grid gap-1">
                        <Label>Temporary password *</Label>
                        <Input v-model="newForm.password" type="password" />
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" @click="createOpen = false">
                        Cancel
                    </Button>
                    <Button :disabled="creating" @click="createStaff">
                        <UserPlus class="mr-1.5 size-4" />
                        {{ creating ? 'Creating…' : 'Create account' }}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>

        <Dialog
            :open="Boolean(editing)"
            @update:open="(val) => !val && (editing = null)"
        >
            <DialogContent class="max-w-md">
                <DialogHeader>
                    <DialogTitle>Edit staff member</DialogTitle>
                    <DialogDescription v-if="editing">
                        {{ editing.email }} · {{ staffCode(editing.id) }}
                    </DialogDescription>
                </DialogHeader>
                <div class="space-y-3 py-2">
                    <p
                        v-if="editError"
                        class="rounded bg-rose-50 p-2 text-xs text-rose-700"
                    >
                        {{ editError }}
                    </p>
                    <div class="grid gap-1">
                        <Label>Full name *</Label>
                        <Input v-model="editForm.name" />
                    </div>
                    <div class="grid gap-1">
                        <Label>Phone</Label>
                        <Input v-model="editForm.phone" />
                    </div>
                    <div class="space-y-1">
                        <Label>Role</Label>
                        <div class="flex gap-2">
                            <button
                                v-for="r in roles"
                                :key="r"
                                type="button"
                                class="rounded-full border px-3 py-1 text-xs font-semibold"
                                :class="
                                    editForm.role === r
                                        ? 'border-[#0D1B2A] bg-[#0D1B2A] text-white'
                                        : 'border-border'
                                "
                                @click="editForm.role = r"
                            >
                                {{ roleLabel(r) }}
                            </button>
                        </div>
                    </div>
                    <div class="space-y-1">
                        <Label>Account status</Label>
                        <div class="flex gap-2">
                            <button
                                type="button"
                                class="rounded-full border px-3 py-1 text-xs font-semibold"
                                :class="
                                    editForm.is_active
                                        ? 'border-emerald-700 bg-emerald-700 text-white'
                                        : 'border-border'
                                "
                                @click="editForm.is_active = true"
                            >
                                Active
                            </button>
                            <button
                                type="button"
                                class="rounded-full border px-3 py-1 text-xs font-semibold"
                                :class="
                                    !editForm.is_active
                                        ? 'border-rose-700 bg-rose-700 text-white'
                                        : 'border-border'
                                "
                                @click="editForm.is_active = false"
                            >
                                Suspended
                            </button>
                        </div>
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" @click="editing = null">
                        Cancel
                    </Button>
                    <Button :disabled="saving" @click="saveEdit">
                        <BadgeCheck class="mr-1.5 size-4" />
                        {{ saving ? 'Saving…' : 'Save changes' }}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    </div>
</template>
