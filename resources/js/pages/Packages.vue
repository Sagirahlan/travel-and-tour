<script setup lang="ts">
import { Head, Link } from '@inertiajs/vue3';
import {
    BadgeCheck,
    CalendarDays,
    Compass,
    Pencil,
    Plus,
    Trash2,
    Users,
} from '@lucide/vue';
import { onMounted, ref } from 'vue';
import { toast } from 'vue-sonner';
import PackageIcon from '@/components/steadfasttech/PackageIcon.vue';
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
import { formatNaira, percent } from '@/lib/format';
import type {
    Airline,
    Hotel,
    PackageType,
    PackageTypePayload,
    TripType,
} from '@/types/steadfasttech';

defineOptions({
    layout: {
        breadcrumbs: [
            { title: 'Dashboard', href: '/dashboard' },
            { title: 'Packages', href: '/packages' },
        ],
    },
});

const { isManager, canEdit } = useRole();

const loading = ref(true);
const packages = ref<PackageType[]>([]);
const airlines = ref<Airline[]>([]);
const hotels = ref<Hotel[]>([]);

const {
    visibleItems: visiblePackages,
    expanded,
    hasMore,
    toggle,
} = useShowMore(packages, 6);

const modalOpen = ref(false);
const editingId = ref<number | null>(null);
const saving = ref(false);
const formError = ref<string | null>(null);

const form = ref({
    name: '',
    code: '',
    country: '',
    airline_id: null as number | null,
    hotel_id: null as number | null,
    trip_type: null as TripType | null,
    tagline: '',
    description: '',
    base_price: '',
    low_season_multiplier: '0.90',
    high_season_multiplier: '1.15',
    peak_season_multiplier: '1.30',
    slot_limit: '40',
    duration_days: '10',
    is_active: true,
});

async function loadData() {
    loading.value = true;
    try {
        const [pkgList, airlineList, hotelList] = await Promise.all([
            api.packageTypes.list(),
            api.airlines.list(),
            api.hotels.list(),
        ]);
        packages.value = pkgList;
        airlines.value = airlineList;
        hotels.value = hotelList;
    } finally {
        loading.value = false;
    }
}

onMounted(() => {
    void loadData();
});

function openCreate() {
    editingId.value = null;
    formError.value = null;
    form.value = {
        name: '',
        code: '',
        country: '',
        airline_id: null,
        hotel_id: null,
        trip_type: null,
        tagline: '',
        description: '',
        base_price: '',
        low_season_multiplier: '0.90',
        high_season_multiplier: '1.15',
        peak_season_multiplier: '1.30',
        slot_limit: '40',
        duration_days: '10',
        is_active: true,
    };
    modalOpen.value = true;
}

function openEdit(pkg: PackageType) {
    editingId.value = pkg.id;
    formError.value = null;
    form.value = {
        name: pkg.name,
        code: pkg.code,
        country: pkg.country,
        airline_id: pkg.airline_id ?? null,
        hotel_id: pkg.hotel_id ?? null,
        trip_type: pkg.trip_type ?? null,
        tagline: pkg.tagline,
        description: pkg.description,
        base_price: String(pkg.base_price),
        low_season_multiplier: String(pkg.low_season_multiplier),
        high_season_multiplier: String(pkg.high_season_multiplier),
        peak_season_multiplier: String(pkg.peak_season_multiplier),
        slot_limit: String(pkg.slot_limit),
        duration_days: String(pkg.duration_days),
        is_active: pkg.is_active,
    };
    modalOpen.value = true;
}

async function savePackage() {
    saving.value = true;
    formError.value = null;
    try {
        const payload: PackageTypePayload = {
            name: form.value.name.trim(),
            code: form.value.code.trim().toUpperCase(),
            country: form.value.country.trim(),
            airline_id: form.value.airline_id,
            hotel_id: form.value.hotel_id,
            trip_type: form.value.trip_type,
            tagline: form.value.tagline.trim(),
            description: form.value.description.trim(),
            base_price: Number(form.value.base_price) || 0,
            low_season_multiplier:
                Number(form.value.low_season_multiplier) || 0.9,
            high_season_multiplier:
                Number(form.value.high_season_multiplier) || 1.15,
            peak_season_multiplier:
                Number(form.value.peak_season_multiplier) || 1.3,
            slot_limit: Number(form.value.slot_limit) || 1,
            duration_days: Number(form.value.duration_days) || 1,
            is_active: form.value.is_active,
        };
        if (editingId.value) {
            await api.packageTypes.update(editingId.value, payload);
            toast.success('Package updated.');
        } else {
            await api.packageTypes.create(payload);
            toast.success('Package created.');
        }
        modalOpen.value = false;
        await loadData();
    } catch (err) {
        const apiErr = err as ApiError;
        formError.value =
            apiErr.firstError?.() ?? apiErr.message ?? 'Save failed.';
    } finally {
        saving.value = false;
    }
}

async function removePackage(pkg: PackageType) {
    if (!window.confirm(`Delete ${pkg.name} from the catalog?`)) {
        return;
    }
    try {
        await api.packageTypes.remove(pkg.id);
        toast.success('Package removed.');
        await loadData();
    } catch (err) {
        const apiErr = err as ApiError;
        toast.error(
            apiErr.firstError?.() ?? apiErr.message ?? 'Could not delete.',
        );
    }
}
</script>

<template>
    <Head title="Travel Packages" />

    <div class="mx-auto flex w-full max-w-7xl flex-col gap-6 p-4 md:p-6">
        <div
            class="flex flex-col justify-between gap-4 sm:flex-row sm:items-center"
        >
            <div>
                <p
                    class="text-xs font-semibold tracking-wider text-muted-foreground uppercase"
                >
                    Catalog &amp; quotas
                </p>
                <h1 class="text-2xl font-bold tracking-tight">
                    Travel Packages
                </h1>
                <p class="text-sm text-muted-foreground">
                    Standard rates per traveller, seasonal multipliers, and live
                    slot capacity.
                </p>
            </div>
            <div class="flex gap-2">
                <Button v-if="isManager" variant="outline" @click="openCreate">
                    <Plus class="mr-1.5 size-4" />
                    Add package
                </Button>
                <Link v-if="canEdit" href="/bookings/new">
                    <Button class="bg-[#0E6B5C] text-white hover:bg-[#0A4C42]">
                        New booking
                    </Button>
                </Link>
            </div>
        </div>

        <div v-if="loading" class="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <Skeleton class="h-64 rounded-2xl" />
            <Skeleton class="h-64 rounded-2xl" />
            <Skeleton class="h-64 rounded-2xl" />
        </div>

        <Card v-else-if="packages.length === 0">
            <CardContent
                class="flex flex-col items-center gap-2 p-10 text-center"
            >
                <Compass class="size-9 text-muted-foreground" />
                <p class="font-semibold">No active packages</p>
            </CardContent>
        </Card>

        <div v-else class="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            <Card v-for="pkg in visiblePackages" :key="pkg.id">
                <CardContent
                    class="flex h-full flex-col justify-between gap-4 p-5"
                >
                    <div class="space-y-3">
                        <div class="flex items-start justify-between gap-2">
                            <div class="flex items-center gap-3">
                                <div
                                    class="flex size-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"
                                >
                                    <PackageIcon
                                        :code="pkg.code"
                                        class="size-5"
                                    />
                                </div>
                                <div>
                                    <div class="flex items-center gap-2">
                                        <h2 class="font-bold">
                                            {{ pkg.name }}
                                        </h2>
                                        <span
                                            class="rounded bg-[#0D1B2A] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white"
                                        >
                                            {{ pkg.code }}
                                        </span>
                                    </div>
                                    <p class="text-xs text-muted-foreground">
                                        {{ pkg.country }} · {{ pkg.tagline }}
                                    </p>
                                </div>
                            </div>
                            <div v-if="isManager" class="flex gap-1">
                                <button
                                    type="button"
                                    class="rounded p-1.5 hover:bg-muted"
                                    @click="openEdit(pkg)"
                                >
                                    <Pencil class="size-3.5" />
                                </button>
                                <button
                                    type="button"
                                    class="rounded p-1.5 text-rose-600 hover:bg-rose-50"
                                    @click="removePackage(pkg)"
                                >
                                    <Trash2 class="size-3.5" />
                                </button>
                            </div>
                        </div>

                        <p class="text-xs text-muted-foreground">
                            {{ pkg.description }}
                        </p>

                        <div class="flex items-end justify-between">
                            <div>
                                <p class="text-[11px] text-muted-foreground">
                                    Regular rate / person
                                </p>
                                <p class="text-xl font-bold text-emerald-700">
                                    {{ formatNaira(pkg.base_price) }}
                                </p>
                            </div>
                            <div
                                class="text-right text-xs text-muted-foreground"
                            >
                                <p class="inline-flex items-center gap-1">
                                    <CalendarDays class="size-3" />
                                    {{ pkg.duration_days }} days
                                </p>
                                <p class="flex items-center justify-end gap-1">
                                    <Users class="size-3" />
                                    {{ pkg.slots_remaining }} of
                                    {{ pkg.slot_limit }} left
                                </p>
                            </div>
                        </div>

                        <div
                            class="h-1.5 w-full overflow-hidden rounded-full bg-muted"
                        >
                            <div
                                class="h-full rounded-full"
                                :class="
                                    pkg.slots_remaining <= 5
                                        ? 'bg-rose-500'
                                        : 'bg-emerald-600'
                                "
                                :style="{
                                    width: `${percent(pkg.slots_taken, pkg.slot_limit)}%`,
                                }"
                            />
                        </div>

                        <div class="grid grid-cols-3 gap-2 pt-1 text-xs">
                            <div class="rounded-lg border bg-muted/30 p-2">
                                <p class="text-[10px] text-muted-foreground">
                                    Low ({{ pkg.low_season_multiplier }}×)
                                </p>
                                <p class="font-semibold">
                                    {{
                                        formatNaira(
                                            Math.round(
                                                pkg.base_price *
                                                    pkg.low_season_multiplier,
                                            ),
                                            { compact: true },
                                        )
                                    }}
                                </p>
                            </div>
                            <div class="rounded-lg border bg-muted/30 p-2">
                                <p class="text-[10px] text-muted-foreground">
                                    High ({{ pkg.high_season_multiplier }}×)
                                </p>
                                <p class="font-semibold">
                                    {{
                                        formatNaira(
                                            Math.round(
                                                pkg.base_price *
                                                    pkg.high_season_multiplier,
                                            ),
                                            { compact: true },
                                        )
                                    }}
                                </p>
                            </div>
                            <div class="rounded-lg border bg-muted/30 p-2">
                                <p class="text-[10px] text-muted-foreground">
                                    Peak ({{ pkg.peak_season_multiplier }}×)
                                </p>
                                <p class="font-semibold">
                                    {{
                                        formatNaira(
                                            Math.round(
                                                pkg.base_price *
                                                    pkg.peak_season_multiplier,
                                            ),
                                            { compact: true },
                                        )
                                    }}
                                </p>
                            </div>
                        </div>
                    </div>

                    <Link v-if="canEdit" href="/bookings/new">
                        <Button variant="outline" size="sm" class="w-full">
                            Book {{ pkg.name }}
                        </Button>
                    </Link>
                </CardContent>
            </Card>
        </div>

        <ShowMoreButton
            v-if="hasMore"
            :expanded="expanded"
            :count="packages.length"
            @toggle="toggle"
        />

        <!-- Create / Edit Package Dialog -->
        <Dialog v-model:open="modalOpen">
            <DialogContent class="max-h-[90vh] max-w-lg overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>
                        {{ editingId ? 'Edit package' : 'Add travel package' }}
                    </DialogTitle>
                    <DialogDescription>
                        Configure base pricing, seasonal multipliers, and slot
                        limits.
                    </DialogDescription>
                </DialogHeader>
                <div class="grid gap-3 py-2">
                    <p
                        v-if="formError"
                        class="rounded bg-rose-50 p-2 text-xs text-rose-700"
                    >
                        {{ formError }}
                    </p>
                    <div class="grid gap-3 sm:grid-cols-2">
                        <div class="grid gap-1">
                            <Label>Package name *</Label>
                            <Input
                                v-model="form.name"
                                placeholder="Umrah VIP"
                            />
                        </div>
                        <div class="grid gap-1">
                            <Label>Code *</Label>
                            <Input
                                v-model="form.code"
                                placeholder="UMR"
                                class="uppercase"
                            />
                        </div>
                    </div>
                    <div class="grid gap-3 sm:grid-cols-2">
                        <div class="grid gap-1">
                            <Label>Country *</Label>
                            <Input
                                v-model="form.country"
                                placeholder="Saudi Arabia"
                            />
                        </div>
                        <div class="grid gap-1">
                            <Label>Base price (₦) *</Label>
                            <Input v-model="form.base_price" type="number" />
                        </div>
                    </div>
                    <div class="grid gap-1">
                        <Label>Tagline *</Label>
                        <Input v-model="form.tagline" />
                    </div>
                    <div class="grid gap-1">
                        <Label>Description *</Label>
                        <Input v-model="form.description" />
                    </div>
                    <div class="grid gap-3 sm:grid-cols-2">
                        <div class="grid gap-1">
                            <Label>Slot limit *</Label>
                            <Input v-model="form.slot_limit" type="number" />
                        </div>
                        <div class="grid gap-1">
                            <Label>Duration (days) *</Label>
                            <Input v-model="form.duration_days" type="number" />
                        </div>
                    </div>
                    <div class="grid grid-cols-3 gap-2">
                        <div class="grid gap-1">
                            <Label>Low ×</Label>
                            <Input
                                v-model="form.low_season_multiplier"
                                type="number"
                                step="0.05"
                            />
                        </div>
                        <div class="grid gap-1">
                            <Label>High ×</Label>
                            <Input
                                v-model="form.high_season_multiplier"
                                type="number"
                                step="0.05"
                            />
                        </div>
                        <div class="grid gap-1">
                            <Label>Peak ×</Label>
                            <Input
                                v-model="form.peak_season_multiplier"
                                type="number"
                                step="0.05"
                            />
                        </div>
                    </div>
                    <div class="grid gap-3 sm:grid-cols-2">
                        <div class="grid gap-1">
                            <Label>Default airline</Label>
                            <select
                                v-model="form.airline_id"
                                class="h-9 rounded-md border bg-background px-2 text-sm"
                            >
                                <option :value="null">None</option>
                                <option
                                    v-for="a in airlines"
                                    :key="a.id"
                                    :value="a.id"
                                >
                                    {{ a.name }}
                                </option>
                            </select>
                        </div>
                        <div class="grid gap-1">
                            <Label>Default hotel</Label>
                            <select
                                v-model="form.hotel_id"
                                class="h-9 rounded-md border bg-background px-2 text-sm"
                            >
                                <option :value="null">None</option>
                                <option
                                    v-for="h in hotels"
                                    :key="h.id"
                                    :value="h.id"
                                >
                                    {{ h.name }}
                                </option>
                            </select>
                        </div>
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" @click="modalOpen = false">
                        Cancel
                    </Button>
                    <Button :disabled="saving" @click="savePackage">
                        <BadgeCheck class="mr-1.5 size-4" />
                        {{ saving ? 'Saving…' : 'Save package' }}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    </div>
</template>
