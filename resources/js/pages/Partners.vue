<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import {
    BadgeCheck,
    BedDouble,
    Pencil,
    Plane,
    Plus,
    Star,
    Trash2,
} from '@lucide/vue';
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
import { formatNaira } from '@/lib/format';
import type {
    Airline,
    AirlineFeeType,
    CabinClass,
    Hotel,
    HotelFeeType,
    RoomType,
} from '@/types/steadfasttech';

defineOptions({
    layout: {
        breadcrumbs: [
            { title: 'Dashboard', href: '/dashboard' },
            { title: 'Hotels & Airlines', href: '/partners' },
        ],
    },
});

const { isManager } = useRole();

const tab = ref<'hotels' | 'airlines'>('hotels');
const loading = ref(true);
const hotels = ref<Hotel[]>([]);
const airlines = ref<Airline[]>([]);

const {
    visibleItems: visibleHotels,
    expanded: hotelsExpanded,
    hasMore: hotelsHaveMore,
    toggle: toggleHotels,
} = useShowMore(hotels, 4);
const {
    visibleItems: visibleAirlines,
    expanded: airlinesExpanded,
    hasMore: airlinesHaveMore,
    toggle: toggleAirlines,
} = useShowMore(airlines, 4);

const modalOpen = ref(false);
const editingId = ref<number | null>(null);
const saving = ref(false);
const formError = ref<string | null>(null);

const form = ref({
    name: '',
    city: '',
    country: '',
    star_rating: '4',
    iata_code: '',
    fee_type: 'per_night' as HotelFeeType | AirlineFeeType,
    fee_amount: '',
    contact_phone: '',
    class_fees: {
        economy: '',
        premium_economy: '',
        business: '',
        first: '',
    } as Record<CabinClass, string>,
    room_fees: {
        single: '',
        double: '',
        twin: '',
        deluxe: '',
        suite: '',
    } as Record<RoomType, string>,
});

async function loadData() {
    loading.value = true;
    try {
        const [h, a] = await Promise.all([
            api.hotels.list(),
            api.airlines.list(),
        ]);
        hotels.value = h;
        airlines.value = a;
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
        city: '',
        country: '',
        star_rating: '4',
        iata_code: '',
        fee_type: tab.value === 'hotels' ? 'per_night' : 'per_passenger',
        fee_amount: '',
        contact_phone: '',
        class_fees: {
            economy: '',
            premium_economy: '',
            business: '',
            first: '',
        },
        room_fees: {
            single: '',
            double: '',
            twin: '',
            deluxe: '',
            suite: '',
        },
    };
    modalOpen.value = true;
}

function openEditHotel(hotel: Hotel) {
    tab.value = 'hotels';
    editingId.value = hotel.id;
    formError.value = null;
    const roomFees: Record<RoomType, string> = {
        single: '',
        double: '',
        twin: '',
        deluxe: '',
        suite: '',
    };
    for (const rt of hotel.room_types ?? []) {
        roomFees[rt.type] = rt.fee_amount === null ? '' : String(rt.fee_amount);
    }
    form.value = {
        name: hotel.name,
        city: hotel.city,
        country: hotel.country,
        star_rating: String(hotel.star_rating),
        iata_code: '',
        fee_type: hotel.fee_type,
        fee_amount: String(hotel.fee_amount),
        contact_phone: hotel.contact_phone ?? '',
        class_fees: {
            economy: '',
            premium_economy: '',
            business: '',
            first: '',
        },
        room_fees: roomFees,
    };
    modalOpen.value = true;
}

function openEditAirline(airline: Airline) {
    tab.value = 'airlines';
    editingId.value = airline.id;
    formError.value = null;
    const classFees: Record<CabinClass, string> = {
        economy: '',
        premium_economy: '',
        business: '',
        first: '',
    };
    for (const cls of airline.classes ?? []) {
        classFees[cls.class] =
            cls.fee_amount === null ? '' : String(cls.fee_amount);
    }
    form.value = {
        name: airline.name,
        city: '',
        country: airline.country,
        star_rating: '3',
        iata_code: airline.iata_code,
        fee_type: airline.fee_type,
        fee_amount: String(airline.fee_amount),
        contact_phone: '',
        class_fees: classFees,
        room_fees: {
            single: '',
            double: '',
            twin: '',
            deluxe: '',
            suite: '',
        },
    };
    modalOpen.value = true;
}

async function savePartner() {
    saving.value = true;
    formError.value = null;
    try {
        if (tab.value === 'hotels') {
            const roomTypes = (
                ['single', 'double', 'twin', 'deluxe', 'suite'] as RoomType[]
            ).map((type) => ({
                type,
                fee_amount: form.value.room_fees[type].trim()
                    ? Number(form.value.room_fees[type]) || 0
                    : null,
            }));
            const payload = {
                name: form.value.name.trim(),
                city: form.value.city.trim(),
                country: form.value.country.trim(),
                star_rating: Number(form.value.star_rating) || 3,
                fee_type: form.value.fee_type as HotelFeeType,
                fee_amount: Number(form.value.fee_amount) || 0,
                room_types: roomTypes,
                contact_phone: form.value.contact_phone.trim() || null,
            };
            if (editingId.value) {
                await api.hotels.update(editingId.value, payload);
                toast.success('Hotel updated.');
            } else {
                await api.hotels.create(payload);
                toast.success('Hotel registered.');
            }
        } else {
            const classes = (
                [
                    'economy',
                    'premium_economy',
                    'business',
                    'first',
                ] as CabinClass[]
            ).map((cls) => ({
                class: cls,
                fee_amount: form.value.class_fees[cls].trim()
                    ? Number(form.value.class_fees[cls]) || 0
                    : null,
            }));
            const payload = {
                name: form.value.name.trim(),
                iata_code: form.value.iata_code.trim().toUpperCase(),
                country: form.value.country.trim(),
                fee_type: form.value.fee_type as AirlineFeeType,
                fee_amount:
                    Number(form.value.fee_amount) ||
                    classes.find((c) => c.fee_amount !== null)?.fee_amount ||
                    0,
                classes,
            };
            if (editingId.value) {
                await api.airlines.update(editingId.value, payload);
                toast.success('Airline updated.');
            } else {
                await api.airlines.create(payload);
                toast.success('Airline registered.');
            }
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

async function deletePartner(
    kind: 'hotels' | 'airlines',
    id: number,
    name: string,
) {
    if (!window.confirm(`Remove ${name} from the directory?`)) {
        return;
    }
    try {
        if (kind === 'hotels') {
            await api.hotels.remove(id);
            toast.success('Hotel deleted.');
        } else {
            await api.airlines.remove(id);
            toast.success('Airline deleted.');
        }
        await loadData();
    } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Delete failed.');
    }
}
</script>

<template>
    <Head title="Hotels & Airlines" />

    <div class="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 md:p-6">
        <div
            class="flex flex-col justify-between gap-4 sm:flex-row sm:items-center"
        >
            <div>
                <p
                    class="text-xs font-semibold tracking-wider text-muted-foreground uppercase"
                >
                    Travel partners
                </p>
                <h1 class="text-2xl font-bold tracking-tight">
                    Hotels &amp; Airlines
                </h1>
                <p class="text-sm text-muted-foreground">
                    Registered accommodation and carrier partners with fee
                    schedules.
                </p>
            </div>
            <Button
                v-if="isManager"
                class="bg-[#0E6B5C] text-white hover:bg-[#0A4C42]"
                @click="openCreate"
            >
                <Plus class="mr-1.5 size-4" />
                Add {{ tab === 'hotels' ? 'hotel' : 'airline' }}
            </Button>
        </div>

        <div class="flex gap-2">
            <button
                type="button"
                class="inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold"
                :class="
                    tab === 'hotels'
                        ? 'border-[#0D1B2A] bg-[#0D1B2A] text-white'
                        : 'bg-card hover:bg-muted'
                "
                @click="tab = 'hotels'"
            >
                <BedDouble class="size-4" />
                Hotels ({{ hotels.length }})
            </button>
            <button
                type="button"
                class="inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold"
                :class="
                    tab === 'airlines'
                        ? 'border-[#0D1B2A] bg-[#0D1B2A] text-white'
                        : 'bg-card hover:bg-muted'
                "
                @click="tab = 'airlines'"
            >
                <Plane class="size-4" />
                Airlines ({{ airlines.length }})
            </button>
        </div>

        <div v-if="loading" class="grid gap-4 md:grid-cols-2">
            <Skeleton class="h-32 rounded-xl" />
            <Skeleton class="h-32 rounded-xl" />
        </div>

        <div v-else-if="tab === 'hotels'" class="grid gap-4 md:grid-cols-2">
            <Card v-for="hotel in visibleHotels" :key="hotel.id">
                <CardContent class="space-y-3 p-5">
                    <div class="flex items-start justify-between gap-2">
                        <div>
                            <h2 class="font-bold">{{ hotel.name }}</h2>
                            <p class="text-xs text-muted-foreground">
                                {{ hotel.city }}, {{ hotel.country }}
                            </p>
                        </div>
                        <div class="flex items-center gap-2">
                            <span
                                class="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800"
                            >
                                <Star class="size-3" />
                                {{ hotel.star_rating }}★
                            </span>
                            <template v-if="isManager">
                                <button
                                    type="button"
                                    class="rounded p-1 hover:bg-muted"
                                    @click="openEditHotel(hotel)"
                                >
                                    <Pencil class="size-3.5" />
                                </button>
                                <button
                                    type="button"
                                    class="rounded p-1 text-rose-600 hover:bg-rose-50"
                                    @click="
                                        deletePartner(
                                            'hotels',
                                            hotel.id,
                                            hotel.name,
                                        )
                                    "
                                >
                                    <Trash2 class="size-3.5" />
                                </button>
                            </template>
                        </div>
                    </div>
                    <div class="flex justify-between text-sm">
                        <span class="text-muted-foreground">
                            {{ hotel.fee_label }}
                        </span>
                        <span class="font-bold text-emerald-700">
                            {{
                                hotel.fee_type === 'percentage'
                                    ? `${hotel.fee_amount}%`
                                    : formatNaira(hotel.fee_amount)
                            }}
                        </span>
                    </div>
                    <div
                        v-if="hotel.room_types?.length"
                        class="flex flex-wrap gap-1.5 border-t pt-2.5"
                    >
                        <span
                            v-for="rt in hotel.room_types.filter(
                                (r) => r.fee_amount !== null,
                            )"
                            :key="rt.type"
                            class="rounded-full bg-muted px-2 py-0.5 font-label-tag text-label-tag text-muted-foreground"
                        >
                            {{ rt.label }}
                            <template v-if="rt.fee_amount !== null">
                                · {{ formatNaira(rt.fee_amount) }}
                            </template>
                        </span>
                    </div>
                </CardContent>
            </Card>
        </div>

        <div v-else class="grid gap-4 md:grid-cols-2">
            <Card v-for="airline in visibleAirlines" :key="airline.id">
                <CardContent class="space-y-3 p-5">
                    <div class="flex items-start justify-between gap-2">
                        <div>
                            <div class="flex items-center gap-2">
                                <h2 class="font-bold">{{ airline.name }}</h2>
                                <span
                                    class="rounded bg-[#0D1B2A] px-2 py-0.5 font-mono text-[11px] font-bold text-white"
                                >
                                    {{ airline.iata_code }}
                                </span>
                            </div>
                            <p class="text-xs text-muted-foreground">
                                {{ airline.country }} · {{ airline.fee_label }}
                            </p>
                        </div>
                        <div v-if="isManager" class="flex gap-1">
                            <button
                                type="button"
                                class="rounded p-1 hover:bg-muted"
                                @click="openEditAirline(airline)"
                            >
                                <Pencil class="size-3.5" />
                            </button>
                            <button
                                type="button"
                                class="rounded p-1 text-rose-600 hover:bg-rose-50"
                                @click="
                                    deletePartner(
                                        'airlines',
                                        airline.id,
                                        airline.name,
                                    )
                                "
                            >
                                <Trash2 class="size-3.5" />
                            </button>
                        </div>
                    </div>

                    <div
                        v-if="airline.classes?.length"
                        class="grid grid-cols-2 gap-2 text-xs"
                    >
                        <div
                            v-for="cls in airline.classes"
                            :key="cls.class"
                            class="flex justify-between rounded border bg-muted/30 px-2.5 py-1.5"
                        >
                            <span class="text-muted-foreground">
                                {{ cls.label }}
                            </span>
                            <span class="font-semibold">
                                {{
                                    cls.fee_amount === null
                                        ? '—'
                                        : airline.fee_type === 'percentage'
                                          ? `${cls.fee_amount}%`
                                          : formatNaira(cls.fee_amount, {
                                                compact: true,
                                            })
                                }}
                            </span>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </div>

        <ShowMoreButton
            v-if="tab === 'hotels' && hotelsHaveMore"
            :expanded="hotelsExpanded"
            :count="hotels.length"
            @toggle="toggleHotels"
        />
        <ShowMoreButton
            v-else-if="tab === 'airlines' && airlinesHaveMore"
            :expanded="airlinesExpanded"
            :count="airlines.length"
            @toggle="toggleAirlines"
        />

        <Dialog v-model:open="modalOpen">
            <DialogContent class="max-w-md">
                <DialogHeader>
                    <DialogTitle>
                        {{ editingId ? 'Edit' : 'Add' }}
                        {{ tab === 'hotels' ? 'hotel' : 'airline' }}
                    </DialogTitle>
                    <DialogDescription>
                        Partner details and fee structure.
                    </DialogDescription>
                </DialogHeader>

                <div class="grid gap-3 py-2">
                    <p
                        v-if="formError"
                        class="rounded bg-rose-50 p-2 text-xs text-rose-700"
                    >
                        {{ formError }}
                    </p>
                    <div class="grid gap-1">
                        <Label>Name *</Label>
                        <Input v-model="form.name" />
                    </div>

                    <template v-if="tab === 'hotels'">
                        <div class="grid gap-3 sm:grid-cols-2">
                            <div class="grid gap-1">
                                <Label>City *</Label>
                                <Input v-model="form.city" />
                            </div>
                            <div class="grid gap-1">
                                <Label>Country *</Label>
                                <Input v-model="form.country" />
                            </div>
                        </div>
                        <div class="grid gap-3 sm:grid-cols-2">
                            <div class="grid gap-1">
                                <Label>Star rating</Label>
                                <Input
                                    v-model="form.star_rating"
                                    type="number"
                                    min="1"
                                    max="5"
                                />
                            </div>
                            <div class="grid gap-1">
                                <Label>Fee amount *</Label>
                                <Input
                                    v-model="form.fee_amount"
                                    type="number"
                                />
                            </div>
                        </div>
                        <div class="grid gap-2">
                            <Label>Room rates (₦)</Label>
                            <div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
                                <div
                                    v-for="rt in [
                                        'single',
                                        'double',
                                        'twin',
                                        'deluxe',
                                        'suite',
                                    ] as RoomType[]"
                                    :key="rt"
                                    class="grid gap-1"
                                >
                                    <span
                                        class="font-label-caption text-label-caption text-muted-foreground uppercase"
                                        >{{ rt }}</span
                                    >
                                    <Input
                                        v-model="form.room_fees[rt]"
                                        type="number"
                                    />
                                </div>
                            </div>
                        </div>
                        <div class="grid gap-1">
                            <Label>Contact phone</Label>
                            <Input v-model="form.contact_phone" />
                        </div>
                    </template>

                    <template v-else>
                        <div class="grid gap-3 sm:grid-cols-2">
                            <div class="grid gap-1">
                                <Label>IATA code *</Label>
                                <Input
                                    v-model="form.iata_code"
                                    class="uppercase"
                                    placeholder="SV"
                                />
                            </div>
                            <div class="grid gap-1">
                                <Label>Country *</Label>
                                <Input v-model="form.country" />
                            </div>
                        </div>
                        <div class="grid grid-cols-2 gap-2">
                            <div class="grid gap-1">
                                <Label>Economy fee</Label>
                                <Input
                                    v-model="form.class_fees.economy"
                                    type="number"
                                />
                            </div>
                            <div class="grid gap-1">
                                <Label>Business fee</Label>
                                <Input
                                    v-model="form.class_fees.business"
                                    type="number"
                                />
                            </div>
                        </div>
                    </template>
                </div>

                <DialogFooter>
                    <Button variant="outline" @click="modalOpen = false">
                        Cancel
                    </Button>
                    <Button :disabled="saving" @click="savePartner">
                        <BadgeCheck class="mr-1.5 size-4" />
                        {{ saving ? 'Saving…' : 'Save' }}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    </div>
</template>
