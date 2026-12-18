<script setup lang="ts">
import { Head, router } from '@inertiajs/vue3';
import {
    ArrowLeft,
    ArrowRight,
    BadgeCheck,
    CheckCircle2,
    Minus,
    Plus,
    Search,
    ShieldAlert,
    Upload,
    Wallet,
} from '@lucide/vue';
import { computed, onMounted, ref, watch } from 'vue';
import { toast } from 'vue-sonner';
import PackageIcon from '@/components/steadfasttech/PackageIcon.vue';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiError, api } from '@/lib/api';
import {
    formatDate,
    formatNaira,
    normalizeNigerianPhone,
    titleCase,
} from '@/lib/format';
import type {
    Airline,
    CabinClass,
    Client,
    ClientPayload,
    Hotel,
    PackageType,
    RoomType,
    Season,
    TripType,
} from '@/types/steadfasttech';

defineOptions({
    layout: {
        breadcrumbs: [
            { title: 'Dashboard', href: '/dashboard' },
            { title: 'New Booking', href: '/bookings/new' },
        ],
    },
});

const step = ref<0 | 1 | 2>(0);
const mode = ref<'new' | 'returning'>('new');
const errors = ref<Record<string, string>>({});

// NIN duplicate check
const ninStatus = ref<'idle' | 'checking' | 'available'>('idle');
const ninDuplicate = ref(false);
const ninOwner = ref<{ id: number; name: string; phone: string } | null>(null);
const passportPhoto = ref<File | null>(null);

// Returning client picker
const selectedClient = ref<Client | null>(null);
const clientSearch = ref('');
const clientResults = ref<Client[]>([]);
const loadingClients = ref(false);

const form = ref({
    name: '',
    phone: '',
    email: '',
    nin: '',
    id_type: 'passport' as ClientPayload['id_type'],
    id_number: '',
    date_of_birth: '',
    gender: '' as '' | 'male' | 'female',
    address: '',
    next_of_kin_name: '',
    next_of_kin_phone: '',
    next_of_kin_relationship: '',
    next_of_kin_address: '',
});

// Package & itinerary
const packages = ref<PackageType[]>([]);
const airlines = ref<Airline[]>([]);
const hotels = ref<Hotel[]>([]);
const depositPercent = ref(30);

const countryFilter = ref<string | null>(null);
const packageId = ref<number | null>(null);
const airlineId = ref<number | null>(null);
const hotelId = ref<number | null>(null);
const tripType = ref<TripType | null>(null);
const cabinClass = ref<CabinClass | null>(null);
const roomType = ref<RoomType | null>(null);
const travellers = ref(2);
const season = ref<Season>('regular');
const departure = ref('');
const returnDate = ref('');
const notes = ref('');
const submitting = ref(false);

const countries = computed(() =>
    Array.from(new Set(packages.value.map((p) => p.country).filter(Boolean))),
);
const filteredPackages = computed(() =>
    packages.value.filter(
        (p) => !countryFilter.value || p.country === countryFilter.value,
    ),
);
const selectedPackage = computed(
    () => packages.value.find((p) => p.id === packageId.value) ?? null,
);

const multiplier = computed(() => {
    const pkg = selectedPackage.value;
    if (!pkg) {
        return 1;
    }
    return (
        {
            low: pkg.low_season_multiplier,
            regular: 1,
            high: pkg.high_season_multiplier,
            peak: pkg.peak_season_multiplier,
        }[season.value] ?? 1
    );
});
const perPerson = computed(() =>
    Math.round((selectedPackage.value?.base_price ?? 0) * multiplier.value),
);

const subtotal = computed(() => perPerson.value * travellers.value);
const selectedAirline = computed(
    () => airlines.value.find((a) => a.id === airlineId.value) ?? null,
);
const selectedHotel = computed(
    () => hotels.value.find((h) => h.id === hotelId.value) ?? null,
);
const offeredCabinClasses = computed(
    () =>
        selectedAirline.value?.classes.filter((c) => c.fee_amount !== null) ??
        [],
);
const offeredRoomTypes = computed(
    () =>
        selectedHotel.value?.room_types?.filter((r) => r.fee_amount !== null) ??
        [],
);
const stayNights = computed(() => {
    if (departure.value && returnDate.value) {
        const diff = Math.round(
            (new Date(returnDate.value).getTime() -
                new Date(departure.value).getTime()) /
                86400000,
        );
        return Math.max(1, diff);
    }
    return Math.max(1, selectedPackage.value?.duration_days ?? 1);
});
const airlineExtra = computed(() => {
    const airline = selectedAirline.value;
    if (!airline || !cabinClass.value) {
        return 0;
    }
    const fee = airline.classes.find(
        (c) => c.class === cabinClass.value,
    )?.fee_amount;
    if (fee === null || fee === undefined) {
        return 0;
    }
    const raw =
        airline.fee_type === 'per_booking'
            ? fee
            : airline.fee_type === 'percentage'
              ? (subtotal.value * fee) / 100
              : fee * travellers.value;
    return Math.round(raw);
});
const hotelExtra = computed(() => {
    const hotel = selectedHotel.value;
    if (!hotel || !roomType.value) {
        return 0;
    }
    const fee = hotel.room_types?.find(
        (r) => r.type === roomType.value,
    )?.fee_amount;
    if (fee === null || fee === undefined) {
        return 0;
    }
    const raw =
        hotel.fee_type === 'per_booking'
            ? fee
            : hotel.fee_type === 'percentage'
              ? (subtotal.value * fee) / 100
              : fee * stayNights.value;
    return Math.round(raw);
});
const cabinClassLabel = computed(
    () =>
        offeredCabinClasses.value.find((c) => c.class === cabinClass.value)
            ?.label ?? '',
);
const roomTypeLabel = computed(
    () =>
        offeredRoomTypes.value.find((r) => r.type === roomType.value)?.label ??
        '',
);

const total = computed(
    () => subtotal.value + airlineExtra.value + hotelExtra.value,
);
const minimumDeposit = computed(() =>
    Math.round((total.value * depositPercent.value) / 100),
);
const slotsLeft = computed(() => selectedPackage.value?.slots_remaining ?? 0);

// Live NIN duplicate check
let ninTimer: ReturnType<typeof setTimeout> | null = null;
watch(
    () => form.value.nin,
    (val) => {
        if (ninTimer) {
            clearTimeout(ninTimer);
        }
        const trimmed = val.trim().toUpperCase();
        if (trimmed.length < 5) {
            ninStatus.value = 'idle';
            ninDuplicate.value = false;
            ninOwner.value = null;
            return;
        }
        ninStatus.value = 'checking';
        ninDuplicate.value = false;
        ninTimer = setTimeout(async () => {
            try {
                const res = await api.clients.checkId(trimmed);
                if (res.exists) {
                    ninDuplicate.value = true;
                    ninOwner.value = res.client;
                    ninStatus.value = 'idle';
                } else {
                    ninDuplicate.value = false;
                    ninOwner.value = null;
                    ninStatus.value = 'available';
                }
            } catch {
                ninStatus.value = 'idle';
            }
        }, 500);
    },
);

// Returning client search
let clientTimer: ReturnType<typeof setTimeout> | null = null;
watch(clientSearch, (val) => {
    if (clientTimer) {
        clearTimeout(clientTimer);
    }
    clientTimer = setTimeout(async () => {
        loadingClients.value = true;
        try {
            const res = await api.clients.list({
                search: val.trim() || undefined,
            });
            clientResults.value = res.data;
        } finally {
            loadingClients.value = false;
        }
    }, 300);
});

watch(mode, async (nextMode) => {
    errors.value = {};
    if (nextMode === 'returning' && clientResults.value.length === 0) {
        loadingClients.value = true;
        try {
            const res = await api.clients.list();
            clientResults.value = res.data;
        } finally {
            loadingClients.value = false;
        }
    }
});

watch(airlineId, () => {
    cabinClass.value = null;
});
watch(hotelId, () => {
    roomType.value = null;
});

onMounted(async () => {
    try {
        const [pkgList, airlineList, hotelList, settingsData] =
            await Promise.all([
                api.packageTypes.list(),
                api.airlines.list(),
                api.hotels.list(),
                api.settings.get(),
            ]);
        packages.value = pkgList;
        airlines.value = airlineList;
        hotels.value = hotelList;
        depositPercent.value = settingsData.deposit_percent ?? 30;
    } catch (err) {
        toast.error(
            err instanceof Error
                ? err.message
                : 'Could not load packages and settings.',
        );
    }
});

function selectPackage(pkg: PackageType) {
    packageId.value = pkg.id;
    airlineId.value = pkg.airline_id ?? null;
    hotelId.value = pkg.hotel_id ?? null;
    tripType.value = pkg.trip_type ?? null;
    cabinClass.value = null;
    roomType.value = null;
    travellers.value = Math.min(
        Math.max(travellers.value, 1),
        Math.max(pkg.slots_remaining, 1),
    );
    errors.value = {};
}

function onPassportSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    passportPhoto.value = input.files?.[0] ?? null;
}

function validateStepOne(): boolean {
    if (mode.value === 'returning') {
        if (!selectedClient.value) {
            errors.value = { client: 'Choose an existing client to continue.' };
            return false;
        }
        errors.value = {};
        return true;
    }

    const next: Record<string, string> = {};
    if (
        !form.value.name.trim() ||
        form.value.name.trim().split(/\s+/).length < 2
    ) {
        next.name =
            'Enter the full name exactly as it appears on the passport.';
    }
    if (
        normalizeNigerianPhone(form.value.phone).replace(/\D/g, '').length < 13
    ) {
        next.phone = 'Enter a valid Nigerian phone number, e.g. 0803 000 0000.';
    }
    if (!form.value.nin.trim()) {
        next.nin = 'The NIN is required.';
    } else if (ninStatus.value === 'checking') {
        next.nin = 'Verifying NIN — try again in a moment.';
    } else if (ninDuplicate.value) {
        next.nin =
            'This NIN is already registered. Duplicate profiles are prohibited.';
    }
    if (!form.value.id_number.trim()) {
        next.id_number = 'Passport / ID number is required for KYC.';
    }
    if (!passportPhoto.value) {
        next.passport_photo = 'Attach a picture or scan of the passport page.';
    }
    if (!form.value.next_of_kin_name.trim()) {
        next.next_of_kin_name = 'Next of kin name is required.';
    }
    if (
        normalizeNigerianPhone(form.value.next_of_kin_phone).replace(/\D/g, '')
            .length < 13
    ) {
        next.next_of_kin_phone = 'Enter a valid next of kin phone number.';
    }
    errors.value = next;
    return Object.keys(next).length === 0;
}

function validateStepTwo(): boolean {
    const next: Record<string, string> = {};
    if (!selectedPackage.value) {
        next.package = 'Select a travel package to continue.';
    }
    if (
        selectedPackage.value &&
        travellers.value > selectedPackage.value.slots_remaining
    ) {
        next.travellers = `Only ${selectedPackage.value.slots_remaining} slot(s) remain.`;
    }
    if (
        departure.value &&
        returnDate.value &&
        returnDate.value < departure.value
    ) {
        next.returnDate = 'Return date must be after departure.';
    }
    errors.value = next;
    return Object.keys(next).length === 0;
}

function goNext() {
    if (step.value === 0 && !validateStepOne()) {
        return;
    }
    if (step.value === 1 && !validateStepTwo()) {
        return;
    }
    errors.value = {};
    step.value = step.value === 0 ? 1 : 2;
}

async function submit() {
    if (!selectedPackage.value) {
        return;
    }
    submitting.value = true;
    errors.value = {};
    try {
        let clientId = selectedClient.value?.id;
        if (!clientId) {
            const payload: ClientPayload = {
                name: form.value.name.trim(),
                phone: normalizeNigerianPhone(form.value.phone),
                email: form.value.email.trim() || null,
                nin: form.value.nin.trim().toUpperCase(),
                id_type: form.value.id_type,
                id_number: form.value.id_number.trim().toUpperCase(),
                date_of_birth: form.value.date_of_birth || null,
                gender: form.value.gender || null,
                address: form.value.address.trim() || null,
                next_of_kin_name: form.value.next_of_kin_name.trim(),
                next_of_kin_phone: normalizeNigerianPhone(
                    form.value.next_of_kin_phone,
                ),
                next_of_kin_relationship:
                    form.value.next_of_kin_relationship.trim() || null,
                next_of_kin_address:
                    form.value.next_of_kin_address.trim() || null,
            };
            const created = await api.clients.create(payload);
            clientId = created.id;

            if (passportPhoto.value) {
                await api.documents.upload(
                    clientId,
                    passportPhoto.value,
                    'passport',
                );
            }
        }

        const booking = await api.bookings.create({
            client_id: clientId,
            package_type_id: selectedPackage.value.id,
            airline_id: airlineId.value,
            hotel_id: hotelId.value,
            trip_type: tripType.value,
            cabin_class: cabinClass.value,
            room_type: roomType.value,
            travellers_count: travellers.value,
            season: season.value,
            departure_date: departure.value || null,
            return_date: returnDate.value || null,
            notes: notes.value.trim() || null,
        });

        toast.success(
            `Booking ${booking.reference} created. Collect the deposit to issue a tag.`,
        );
        router.visit(`/bookings/${booking.id}/payment`);
    } catch (err) {
        const apiErr = err as ApiError;
        if (apiErr.errors) {
            const mapped: Record<string, string> = {};
            Object.entries(apiErr.errors).forEach(([k, v]) => {
                mapped[k] = v[0];
            });
            errors.value = mapped;
            if (
                mapped.name ||
                mapped.phone ||
                mapped.nin ||
                mapped.id_number ||
                mapped.next_of_kin_name
            ) {
                step.value = 0;
            } else if (mapped.package_type_id || mapped.travellers_count) {
                step.value = 1;
            }
        }
        toast.error(
            apiErr.firstError?.() ??
                apiErr.message ??
                'Could not create the booking.',
        );
    } finally {
        submitting.value = false;
    }
}
</script>

<template>
    <Head title="Register Client & New Booking" />

    <div
        class="mx-auto flex w-full max-w-[1440px] flex-col gap-space-xl p-4 md:p-6"
    >
        <!-- Header + progress stepper -->
        <section
            class="rounded-xl border border-outline-variant bg-surface-container-lowest p-4"
        >
            <div
                class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"
            >
                <div>
                    <h1
                        class="font-headline-lg text-headline-lg text-on-surface"
                    >
                        New Registration
                    </h1>
                    <p
                        class="font-body-md text-body-md text-on-surface-variant"
                    >
                        KYC validation, itinerary selection, and mandatory
                        {{ depositPercent }}% deposit floor calculation.
                    </p>
                </div>

                <div class="flex flex-wrap items-center gap-2">
                    <template
                        v-for="(label, idx) in ['Client', 'Package', 'Review']"
                        :key="label"
                    >
                        <div
                            class="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5"
                            :class="
                                step === idx
                                    ? 'bg-primary-container text-on-primary'
                                    : idx < step
                                      ? 'border border-primary-fixed-dim bg-primary-fixed text-on-primary-fixed-variant'
                                      : 'border border-outline-variant bg-surface-container-low text-on-surface-variant'
                            "
                        >
                            <CheckCircle2 v-if="idx < step" class="size-4" />
                            <span
                                v-else
                                class="font-label-numeric text-label-numeric"
                                >{{ idx + 1 }}</span
                            >
                            <span
                                class="font-body-sm text-body-sm"
                                :class="{
                                    'font-semibold': step === idx,
                                }"
                                >{{ label }}</span
                            >
                        </div>
                        <span
                            v-if="idx < 2"
                            class="font-body-sm text-outline-variant"
                            >›</span
                        >
                    </template>
                </div>
            </div>
        </section>

        <!-- STEP 1: KYC -->
        <template v-if="step === 0">
            <div class="flex flex-wrap gap-2">
                <button
                    type="button"
                    class="rounded-lg border px-4 py-2 font-headline-sm text-headline-sm transition"
                    :class="
                        mode === 'new'
                            ? 'border-primary-container bg-primary-container text-on-primary'
                            : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low'
                    "
                    @click="mode = 'new'"
                >
                    New client
                </button>
                <button
                    type="button"
                    class="rounded-lg border px-4 py-2 font-headline-sm text-headline-sm transition"
                    :class="
                        mode === 'returning'
                            ? 'border-primary-container bg-primary-container text-on-primary'
                            : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low'
                    "
                    @click="mode = 'returning'"
                >
                    Existing client
                </button>
            </div>

            <!-- Returning client -->
            <section
                v-if="mode === 'returning'"
                class="space-y-4 rounded-xl border border-outline-variant bg-surface-container-lowest p-5"
            >
                <div class="relative">
                    <Search
                        class="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-on-surface-variant"
                    />
                    <Input
                        v-model="clientSearch"
                        placeholder="Search client…"
                        class="pl-9"
                    />
                </div>
                <p
                    v-if="errors.client"
                    class="text-error font-body-sm text-body-sm"
                >
                    {{ errors.client }}
                </p>
                <div class="grid gap-3 sm:grid-cols-2">
                    <button
                        v-for="c in clientResults"
                        :key="c.id"
                        type="button"
                        class="flex items-center justify-between gap-3 rounded-lg border p-3 text-left transition"
                        :class="
                            selectedClient?.id === c.id
                                ? 'border-primary-container bg-primary-fixed/30'
                                : 'border-outline-variant hover:bg-surface-container-low'
                        "
                        @click="selectedClient = c"
                    >
                        <div class="min-w-0">
                            <p
                                class="truncate font-headline-sm text-headline-sm text-on-surface"
                            >
                                {{ c.name }}
                            </p>
                            <p
                                class="truncate font-body-sm text-body-sm text-on-surface-variant"
                            >
                                {{ c.phone }} · {{ c.id_type }}
                                {{ c.id_number }}
                            </p>
                        </div>
                        <span
                            v-if="c.latest_booking?.tag_number"
                            class="rounded border border-outline-variant bg-surface-container-low px-2 py-0.5 font-label-tag text-label-tag text-on-surface"
                        >
                            {{ c.latest_booking.tag_number }}
                        </span>
                    </button>
                </div>
                <p
                    v-if="loadingClients"
                    class="font-body-sm text-body-sm text-on-surface-variant"
                >
                    Loading…
                </p>
            </section>

            <!-- New client -->
            <div v-else class="grid items-start gap-6 lg:grid-cols-12">
                <section
                    class="rounded-xl border border-outline-variant bg-surface-container-lowest p-5 lg:col-span-8"
                >
                    <div
                        class="mb-4 flex items-center justify-between border-b border-outline-variant pb-4"
                    >
                        <div class="flex items-center gap-2.5">
                            <BadgeCheck class="size-5 text-primary" />
                            <h2
                                class="font-headline-md text-headline-md text-on-surface"
                            >
                                Client Details
                            </h2>
                        </div>
                        <span
                            class="rounded border border-outline-variant bg-surface-container-low px-2 py-0.5 font-label-tag text-label-tag text-on-surface-variant"
                        >
                            NEW
                        </span>
                    </div>

                    <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div>
                            <label
                                class="mb-1.5 block font-body-sm text-body-sm font-medium text-on-surface-variant"
                                >Name *</label
                            >
                            <Input
                                v-model="form.name"
                                placeholder="Surname First-name Middle-name"
                            />
                            <p
                                v-if="errors.name"
                                class="text-error mt-1 font-body-sm text-body-sm"
                            >
                                {{ errors.name }}
                            </p>
                        </div>

                        <div>
                            <label
                                class="mb-1.5 block font-body-sm text-body-sm font-medium text-on-surface-variant"
                                >Phone *</label
                            >
                            <Input
                                v-model="form.phone"
                                placeholder="0803 000 0000"
                                class="font-label-numeric"
                            />
                            <p
                                v-if="errors.phone"
                                class="text-error mt-1 font-body-sm text-body-sm"
                            >
                                {{ errors.phone }}
                            </p>
                        </div>

                        <div>
                            <label
                                class="mb-1.5 block font-body-sm text-body-sm font-medium text-on-surface-variant"
                                >Email</label
                            >
                            <Input
                                v-model="form.email"
                                type="email"
                                placeholder="traveller@example.com"
                            />
                        </div>

                        <div>
                            <div
                                class="mb-1.5 flex items-center justify-between"
                            >
                                <label
                                    class="font-body-sm text-body-sm font-medium text-on-surface-variant"
                                    >NIN *</label
                                >
                                <span
                                    v-if="ninStatus === 'checking'"
                                    class="font-label-tag text-label-tag text-on-surface-variant"
                                    >Checking…</span
                                >
                                <span
                                    v-else-if="ninStatus === 'available'"
                                    class="inline-flex items-center gap-1.5 rounded-full bg-primary-fixed px-2 py-0.5 font-label-tag text-label-tag text-on-primary-fixed-variant"
                                >
                                    <span
                                        class="size-1.5 rounded-full bg-primary-container"
                                    />
                                    Unique ID
                                </span>
                                <span
                                    v-else-if="ninDuplicate"
                                    class="text-error font-label-tag text-label-tag"
                                    >Duplicate ({{ ninOwner?.name }})</span
                                >
                            </div>
                            <Input
                                v-model="form.nin"
                                placeholder="e.g. 12345678901"
                                class="font-label-tag uppercase"
                                :class="{
                                    'border-primary-container':
                                        ninStatus === 'available',
                                    'border-error': ninDuplicate,
                                }"
                            />
                            <p
                                class="mt-1.5 flex items-center gap-1 font-body-sm text-body-sm text-on-surface-variant"
                            >
                                <ShieldAlert class="size-3.5 text-primary" />
                                Strict duplicate-ID block policy active across
                                all manifests.
                            </p>
                            <p
                                v-if="errors.nin"
                                class="text-error mt-1 font-body-sm text-body-sm"
                            >
                                {{ errors.nin }}
                            </p>
                        </div>

                        <div>
                            <label
                                class="mb-1.5 block font-body-sm text-body-sm font-medium text-on-surface-variant"
                                >ID type</label
                            >
                            <div class="flex flex-wrap gap-1.5">
                                <button
                                    v-for="t in [
                                        {
                                            label: 'Passport',
                                            value: 'passport',
                                        },
                                        { label: 'NIN', value: 'NIN' },
                                        {
                                            label: 'Driver licence',
                                            value: 'drivers_license',
                                        },
                                    ] as const"
                                    :key="t.value"
                                    type="button"
                                    class="rounded-full border px-3 py-1 font-body-sm text-body-sm font-semibold transition"
                                    :class="
                                        form.id_type === t.value
                                            ? 'border-primary-container bg-primary-container text-on-primary'
                                            : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant'
                                    "
                                    @click="form.id_type = t.value"
                                >
                                    {{ t.label }}
                                </button>
                            </div>
                        </div>

                        <div>
                            <label
                                class="mb-1.5 block font-body-sm text-body-sm font-medium text-on-surface-variant"
                                >ID number</label
                            >
                            <Input
                                v-model="form.id_number"
                                placeholder="e.g. A10849204"
                                class="font-label-tag uppercase"
                            />
                            <p
                                v-if="errors.id_number"
                                class="text-error mt-1 font-body-sm text-body-sm"
                            >
                                {{ errors.id_number }}
                            </p>
                        </div>

                        <div>
                            <label
                                class="mb-1.5 block font-body-sm text-body-sm font-medium text-on-surface-variant"
                                >Date of birth</label
                            >
                            <Input v-model="form.date_of_birth" type="date" />
                        </div>

                        <div>
                            <label
                                class="mb-1.5 block font-body-sm text-body-sm font-medium text-on-surface-variant"
                                >Gender</label
                            >
                            <div class="flex gap-2">
                                <button
                                    v-for="g in ['male', 'female'] as const"
                                    :key="g"
                                    type="button"
                                    class="rounded-full border px-3 py-1 font-body-sm text-body-sm font-semibold transition"
                                    :class="
                                        form.gender === g
                                            ? 'border-primary-container bg-primary-container text-on-primary'
                                            : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant'
                                    "
                                    @click="
                                        form.gender = form.gender === g ? '' : g
                                    "
                                >
                                    {{ titleCase(g) }}
                                </button>
                            </div>
                        </div>

                        <div class="md:col-span-2">
                            <label
                                class="mb-1.5 block font-body-sm text-body-sm font-medium text-on-surface-variant"
                                >Address</label
                            >
                            <Input
                                v-model="form.address"
                                placeholder="Street, city, state"
                            />
                        </div>
                    </div>
                </section>

                <div class="space-y-6 lg:col-span-4">
                    <section
                        class="space-y-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-5"
                    >
                        <h2 class="font-headline-sm text-headline-sm">
                            Passport page *
                        </h2>
                        <p
                            class="font-body-sm text-body-sm text-on-surface-variant"
                        >
                            Upload an image or PDF scan of the international
                            passport page.
                        </p>
                        <label
                            class="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-outline-variant p-5 text-center transition hover:bg-surface-container-low/40"
                        >
                            <Upload class="size-6 text-primary" />
                            <span
                                class="font-body-sm text-body-sm font-semibold"
                            >
                                {{
                                    passportPhoto
                                        ? passportPhoto.name
                                        : 'Attach passport'
                                }}
                            </span>
                            <input
                                type="file"
                                accept=".jpg,.jpeg,.png,.pdf"
                                class="hidden"
                                @change="onPassportSelected"
                            />
                        </label>
                        <p
                            v-if="errors.passport_photo"
                            class="text-error font-body-sm text-body-sm"
                        >
                            {{ errors.passport_photo }}
                        </p>
                    </section>

                    <section
                        class="space-y-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-5"
                    >
                        <h2 class="font-headline-sm text-headline-sm">
                            Next of Kin
                        </h2>
                        <div class="grid gap-1">
                            <Label>Name *</Label>
                            <Input
                                v-model="form.next_of_kin_name"
                                placeholder="Emergency contact full name"
                            />
                            <p
                                v-if="errors.next_of_kin_name"
                                class="text-error font-body-sm text-body-sm"
                            >
                                {{ errors.next_of_kin_name }}
                            </p>
                        </div>
                        <div class="grid gap-1">
                            <Label>Phone *</Label>
                            <Input
                                v-model="form.next_of_kin_phone"
                                placeholder="0803 000 0000"
                                class="font-label-numeric"
                            />
                            <p
                                v-if="errors.next_of_kin_phone"
                                class="text-error font-body-sm text-body-sm"
                            >
                                {{ errors.next_of_kin_phone }}
                            </p>
                        </div>
                        <div class="grid gap-1">
                            <Label>Relationship</Label>
                            <Input
                                v-model="form.next_of_kin_relationship"
                                placeholder="Spouse, sibling, parent…"
                            />
                        </div>
                        <div class="grid gap-1">
                            <Label>Address</Label>
                            <Input
                                v-model="form.next_of_kin_address"
                                placeholder="Contact address"
                            />
                        </div>
                    </section>
                </div>
            </div>

            <div class="flex justify-end">
                <button
                    type="button"
                    class="flex min-h-[48px] items-center gap-2 rounded-lg bg-primary-container px-5 font-headline-sm text-headline-sm text-on-primary transition-all hover:bg-primary active:scale-[0.98]"
                    @click="goNext"
                >
                    Continue
                    <ArrowRight class="size-4" />
                </button>
            </div>
        </template>

        <!-- STEP 2: PACKAGE & ITINERARY -->
        <template v-else-if="step === 1">
            <div class="grid items-start gap-6 lg:grid-cols-12">
                <div class="space-y-4 lg:col-span-7">
                    <div
                        class="flex flex-wrap items-center justify-between gap-2"
                    >
                        <div>
                            <h2 class="font-headline-md text-headline-md">
                                Choose Package
                            </h2>
                        </div>
                        <span
                            class="rounded-full border border-outline-variant bg-surface-container-low px-2.5 py-0.5 font-label-tag text-label-tag text-on-surface"
                        >
                            {{ filteredPackages.length }}
                        </span>
                    </div>

                    <div
                        v-if="countries.length > 1"
                        class="flex flex-wrap gap-2"
                    >
                        <button
                            type="button"
                            class="rounded-full border px-3 py-1 font-body-sm text-body-sm font-semibold transition"
                            :class="
                                countryFilter === null
                                    ? 'border-primary-container bg-primary-container text-on-primary'
                                    : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant'
                            "
                            @click="countryFilter = null"
                        >
                            All countries
                        </button>
                        <button
                            v-for="c in countries"
                            :key="c"
                            type="button"
                            class="rounded-full border px-3 py-1 font-body-sm text-body-sm font-semibold transition"
                            :class="
                                countryFilter === c
                                    ? 'border-primary-container bg-primary-container text-on-primary'
                                    : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant'
                            "
                            @click="countryFilter = c"
                        >
                            {{ c }}
                        </button>
                    </div>

                    <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                        <button
                            v-for="pkg in filteredPackages"
                            :key="pkg.id"
                            type="button"
                            class="flex flex-col justify-between gap-3 rounded-lg border p-4 text-left transition"
                            :class="
                                packageId === pkg.id
                                    ? 'border-2 border-tertiary-container bg-tertiary-fixed/20 shadow-sm'
                                    : 'border-outline-variant bg-surface-container-lowest hover:border-primary-container'
                            "
                            @click="selectPackage(pkg)"
                        >
                            <div
                                class="flex w-full items-center justify-between"
                            >
                                <span
                                    class="flex items-center gap-1.5 font-headline-sm text-headline-sm"
                                    :class="
                                        packageId === pkg.id
                                            ? 'text-tertiary'
                                            : 'text-on-surface'
                                    "
                                >
                                    <PackageIcon
                                        :code="pkg.code"
                                        class="size-4"
                                    />
                                    {{ pkg.name }}
                                </span>
                                <span
                                    v-if="packageId === pkg.id"
                                    class="rounded bg-tertiary-container px-1.5 py-0.5 font-label-caption text-label-caption text-on-tertiary uppercase"
                                >
                                    Selected
                                </span>
                                <span
                                    v-else
                                    class="rounded border border-outline-variant bg-surface-container-low px-1.5 py-0.5 font-label-tag text-label-tag text-on-surface-variant"
                                >
                                    {{ pkg.slots_remaining }} left
                                </span>
                            </div>
                            <div>
                                <p
                                    class="font-label-caption text-label-caption uppercase"
                                    :class="
                                        packageId === pkg.id
                                            ? 'text-on-tertiary-fixed-variant'
                                            : 'text-on-surface-variant'
                                    "
                                >
                                    Per person
                                </p>
                                <p
                                    class="mt-0.5 font-label-numeric text-label-numeric"
                                    :class="
                                        packageId === pkg.id
                                            ? 'text-tertiary'
                                            : 'text-on-surface'
                                    "
                                >
                                    {{ formatNaira(pkg.base_price) }}
                                </p>
                                <p
                                    class="font-body-sm text-body-sm text-on-surface-variant"
                                >
                                    {{ pkg.duration_days }}d · {{ pkg.country }}
                                </p>
                            </div>
                        </button>
                    </div>
                    <p
                        v-if="errors.package"
                        class="text-error font-body-sm text-body-sm"
                    >
                        {{ errors.package }}
                    </p>
                </div>

                <aside class="space-y-4 lg:col-span-5">
                    <section
                        class="space-y-4 rounded-xl border border-outline-variant bg-surface-container-lowest p-5"
                    >
                        <div class="flex items-center justify-between">
                            <div>
                                <p class="font-headline-sm text-headline-sm">
                                    Travellers
                                </p>
                                <p
                                    class="font-body-sm text-body-sm text-on-surface-variant"
                                >
                                    {{
                                        selectedPackage
                                            ? `${slotsLeft} slot(s) remaining`
                                            : 'Select a package'
                                    }}
                                </p>
                            </div>
                            <div class="flex items-center gap-2">
                                <button
                                    type="button"
                                    class="flex size-8 items-center justify-center rounded border border-outline-variant bg-surface-container-lowest text-on-surface transition hover:bg-surface-container active:scale-95"
                                    @click="
                                        travellers = Math.max(1, travellers - 1)
                                    "
                                >
                                    <Minus class="size-4" />
                                </button>
                                <span
                                    class="w-8 text-center font-label-numeric text-label-numeric"
                                >
                                    {{ travellers }}
                                </span>
                                <button
                                    type="button"
                                    class="flex size-8 items-center justify-center rounded border border-outline-variant bg-surface-container-lowest text-on-surface transition hover:bg-surface-container active:scale-95"
                                    @click="
                                        travellers = Math.min(
                                            travellers + 1,
                                            Math.max(slotsLeft || 1, 1),
                                            100,
                                        )
                                    "
                                >
                                    <Plus class="size-4" />
                                </button>
                            </div>
                        </div>
                        <p
                            v-if="errors.travellers"
                            class="text-error font-body-sm text-body-sm"
                        >
                            {{ errors.travellers }}
                        </p>

                        <div class="grid gap-1.5">
                            <Label>Season</Label>
                            <div class="grid grid-cols-4 gap-1.5">
                                <button
                                    v-for="s in [
                                        'low',
                                        'regular',
                                        'high',
                                        'peak',
                                    ] as const"
                                    :key="s"
                                    type="button"
                                    class="rounded border py-1.5 font-body-sm text-body-sm font-semibold transition"
                                    :class="
                                        season === s
                                            ? 'border-primary-container bg-primary-container text-on-primary'
                                            : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant'
                                    "
                                    @click="season = s"
                                >
                                    {{ titleCase(s) }}
                                </button>
                            </div>
                        </div>

                        <div class="grid gap-3 sm:grid-cols-2">
                            <div class="grid gap-1">
                                <Label>Departure</Label>
                                <Input v-model="departure" type="date" />
                            </div>
                            <div class="grid gap-1">
                                <Label>Return</Label>
                                <Input v-model="returnDate" type="date" />
                                <p
                                    v-if="errors.returnDate"
                                    class="text-error font-body-sm text-body-sm"
                                >
                                    {{ errors.returnDate }}
                                </p>
                            </div>
                        </div>

                        <div class="grid gap-3 sm:grid-cols-2">
                            <div class="grid gap-1">
                                <Label>Airline</Label>
                                <select
                                    v-model="airlineId"
                                    class="h-9 rounded-md border border-outline-variant bg-surface-container-lowest px-2.5 font-body-sm text-body-sm text-on-surface"
                                >
                                    <option :value="null">
                                        Package default
                                    </option>
                                    <option
                                        v-for="a in airlines"
                                        :key="a.id"
                                        :value="a.id"
                                    >
                                        {{ a.name }} ({{ a.iata_code }})
                                    </option>
                                </select>
                            </div>
                            <div class="grid gap-1">
                                <Label>Hotel</Label>
                                <select
                                    v-model="hotelId"
                                    class="h-9 rounded-md border border-outline-variant bg-surface-container-lowest px-2.5 font-body-sm text-body-sm text-on-surface"
                                >
                                    <option :value="null">
                                        Package default
                                    </option>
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

                        <div
                            v-if="offeredCabinClasses.length"
                            class="grid gap-1.5"
                        >
                            <Label>Cabin class</Label>
                            <div class="flex flex-wrap gap-1.5">
                                <button
                                    v-for="cls in offeredCabinClasses"
                                    :key="cls.class"
                                    type="button"
                                    class="rounded-full border px-3 py-1 font-body-sm text-body-sm font-semibold transition"
                                    :class="
                                        cabinClass === cls.class
                                            ? 'border-primary-container bg-primary-container text-on-primary'
                                            : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant'
                                    "
                                    @click="
                                        cabinClass =
                                            cabinClass === cls.class
                                                ? null
                                                : cls.class
                                    "
                                >
                                    {{ cls.label }}
                                    <span
                                        class="font-label-tag text-label-tag opacity-80"
                                    >
                                        {{ formatNaira(cls.fee_amount ?? 0) }}
                                    </span>
                                </button>
                            </div>
                        </div>

                        <div
                            v-if="offeredRoomTypes.length"
                            class="grid gap-1.5"
                        >
                            <Label>Room type</Label>
                            <div class="flex flex-wrap gap-1.5">
                                <button
                                    v-for="rt in offeredRoomTypes"
                                    :key="rt.type"
                                    type="button"
                                    class="rounded-full border px-3 py-1 font-body-sm text-body-sm font-semibold transition"
                                    :class="
                                        roomType === rt.type
                                            ? 'border-primary-container bg-primary-container text-on-primary'
                                            : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant'
                                    "
                                    @click="
                                        roomType =
                                            roomType === rt.type
                                                ? null
                                                : rt.type
                                    "
                                >
                                    {{ rt.label }}
                                    <span
                                        class="font-label-tag text-label-tag opacity-80"
                                    >
                                        {{ formatNaira(rt.fee_amount ?? 0) }}
                                    </span>
                                </button>
                            </div>
                        </div>

                        <div class="grid gap-1.5">
                            <Label>Trip</Label>
                            <div class="flex flex-wrap gap-2">
                                <button
                                    v-for="opt in [
                                        {
                                            label: 'Round trip',
                                            value: 'round_trip',
                                        },
                                        { label: 'One way', value: 'one_way' },
                                        { label: 'Not set', value: null },
                                    ] as const"
                                    :key="String(opt.value)"
                                    type="button"
                                    class="rounded-full border px-3 py-1 font-body-sm text-body-sm font-semibold transition"
                                    :class="
                                        tripType === opt.value
                                            ? 'border-primary-container bg-primary-container text-on-primary'
                                            : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant'
                                    "
                                    @click="tripType = opt.value"
                                >
                                    {{ opt.label }}
                                </button>
                            </div>
                        </div>
                    </section>

                    <!-- Live ledger -->
                    <section
                        class="space-y-4 rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm"
                    >
                        <div
                            class="flex items-center justify-between border-b border-outline-variant pb-3"
                        >
                            <h2
                                class="font-headline-md text-headline-md text-on-surface"
                            >
                                Summary
                            </h2>
                            <span
                                class="font-label-tag text-label-tag text-on-surface-variant"
                            >
                                {{ titleCase(season) }} ({{
                                    multiplier.toFixed(2)
                                }}×)
                            </span>
                        </div>

                        <div
                            class="flex items-center justify-between rounded-lg border border-outline-variant bg-surface-container-low px-3 py-2.5"
                        >
                            <div>
                                <p
                                    class="font-label-caption text-label-caption text-on-surface-variant uppercase"
                                >
                                    Package
                                </p>
                                <p
                                    class="font-headline-sm text-headline-sm text-on-surface"
                                >
                                    {{
                                        selectedPackage?.name ??
                                        'No package yet'
                                    }}
                                </p>
                            </div>
                            <span
                                class="rounded border border-outline-variant bg-surface-container-lowest px-2 py-1 font-label-tag text-label-tag text-on-surface"
                            >
                                {{ travellers }}
                                {{
                                    travellers === 1
                                        ? 'Traveller'
                                        : 'Travellers'
                                }}
                            </span>
                        </div>

                        <div
                            class="space-y-3 border-b border-outline-variant pb-4"
                        >
                            <div class="flex items-center justify-between">
                                <span
                                    class="font-body-md text-body-md text-on-surface-variant"
                                >
                                    Rate
                                </span>
                                <span
                                    class="font-label-numeric text-label-numeric text-on-surface"
                                >
                                    {{ formatNaira(perPerson) }}
                                </span>
                            </div>
                            <div
                                v-if="airlineExtra > 0"
                                class="flex items-center justify-between"
                            >
                                <span
                                    class="font-body-md text-body-md text-on-surface-variant"
                                >
                                    Cabin · {{ cabinClassLabel }}
                                </span>
                                <span
                                    class="font-label-numeric text-label-numeric text-on-surface"
                                >
                                    +{{ formatNaira(airlineExtra) }}
                                </span>
                            </div>
                            <div
                                v-if="hotelExtra > 0"
                                class="flex items-center justify-between"
                            >
                                <span
                                    class="font-body-md text-body-md text-on-surface-variant"
                                >
                                    Room · {{ roomTypeLabel }} ({{
                                        stayNights
                                    }}n)
                                </span>
                                <span
                                    class="font-label-numeric text-label-numeric text-on-surface"
                                >
                                    +{{ formatNaira(hotelExtra) }}
                                </span>
                            </div>
                            <div class="flex items-center justify-between">
                                <span
                                    class="font-body-md text-body-md text-on-surface-variant"
                                >
                                    Total
                                </span>
                                <span
                                    class="font-label-numeric text-label-numeric text-on-surface"
                                >
                                    {{ formatNaira(total) }}
                                </span>
                            </div>
                        </div>

                        <div
                            class="rounded-lg border border-primary-fixed-dim bg-primary-fixed/40 p-3.5"
                        >
                            <p
                                class="font-body-sm text-body-sm font-semibold text-on-primary-fixed-variant"
                            >
                                {{ depositPercent }}% Deposit
                            </p>
                            <p
                                class="font-headline-lg text-headline-lg text-primary"
                            >
                                {{ formatNaira(minimumDeposit) }}
                            </p>
                        </div>
                    </section>
                </aside>
            </div>

            <div class="flex justify-between gap-3">
                <button
                    type="button"
                    class="flex min-h-[44px] items-center gap-2 rounded-lg border border-outline-variant bg-surface-container-lowest px-4 font-body-md text-body-md font-medium text-on-surface transition hover:bg-surface-container-low"
                    @click="step = 0"
                >
                    <ArrowLeft class="size-4" />
                    Back
                </button>
                <button
                    type="button"
                    class="flex min-h-[48px] items-center gap-2 rounded-lg bg-primary-container px-5 font-headline-sm text-headline-sm text-on-primary transition-all hover:bg-primary active:scale-[0.98]"
                    @click="goNext"
                >
                    Review
                    <ArrowRight class="size-4" />
                </button>
            </div>
        </template>

        <!-- STEP 3: REVIEW & CREATE -->
        <template v-else-if="step === 2 && selectedPackage">
            <div class="grid items-start gap-6 lg:grid-cols-12">
                <section
                    class="space-y-4 rounded-xl border border-outline-variant bg-surface-container-lowest p-6 lg:col-span-8"
                >
                    <div class="flex items-center justify-between">
                        <div>
                            <h2 class="font-headline-md text-headline-md">
                                {{ selectedClient?.name ?? form.name }}
                            </h2>
                            <p
                                class="font-body-sm text-body-sm text-on-surface-variant"
                            >
                                {{
                                    selectedClient?.phone ??
                                    normalizeNigerianPhone(form.phone)
                                }}
                                ·
                                {{
                                    selectedClient
                                        ? `${selectedClient.booking_count} prior booking(s)`
                                        : `NIN ${form.nin.toUpperCase()} · ${form.id_type} ${form.id_number.toUpperCase()}`
                                }}
                            </p>
                        </div>
                        <span
                            class="rounded-full bg-primary-fixed px-2.5 py-0.5 font-label-tag text-label-tag text-on-primary-fixed-variant"
                        >
                            {{ selectedClient ? 'RETURNING' : 'NEW KYC' }}
                        </span>
                    </div>

                    <div
                        class="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-outline-variant bg-surface-container-low p-4"
                    >
                        <div>
                            <p class="font-headline-sm text-headline-sm">
                                {{ selectedPackage.name }}
                            </p>
                            <p
                                class="font-body-sm text-body-sm text-on-surface-variant"
                            >
                                {{ travellers }} traveller(s) ·
                                {{ titleCase(season) }} season ·
                                {{
                                    departure
                                        ? formatDate(departure, 'long')
                                        : 'Departure TBD'
                                }}
                            </p>
                        </div>
                        <div class="text-right">
                            <p
                                class="font-label-caption text-label-caption text-on-surface-variant uppercase"
                            >
                                Total
                            </p>
                            <p
                                class="font-headline-md font-label-numeric text-headline-md"
                            >
                                {{ formatNaira(total) }}
                            </p>
                            <p
                                class="font-body-sm text-body-sm font-semibold text-on-tertiary-fixed-variant"
                            >
                                Min. {{ depositPercent }}% deposit:
                                {{ formatNaira(minimumDeposit) }}
                            </p>
                        </div>
                    </div>

                    <div class="grid gap-1">
                        <Label>Notes</Label>
                        <Input
                            v-model="notes"
                            placeholder="Seat preference, visa notes, corporate approver…"
                        />
                    </div>
                </section>

                <aside class="space-y-4 lg:col-span-4">
                    <div
                        class="space-y-4 rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm"
                    >
                        <h2 class="font-headline-md text-headline-md">
                            Summary
                        </h2>
                        <div
                            class="flex items-center justify-between font-body-md text-body-md"
                        >
                            <span class="text-on-surface-variant"
                                >Per person</span
                            >
                            <span
                                class="font-label-numeric text-label-numeric"
                                >{{ formatNaira(perPerson) }}</span
                            >
                        </div>
                        <div
                            class="flex items-center justify-between font-body-md text-body-md"
                        >
                            <span class="text-on-surface-variant"
                                >Travellers</span
                            >
                            <span
                                class="font-label-numeric text-label-numeric"
                                >{{ travellers }}</span
                            >
                        </div>
                        <div
                            class="flex items-center justify-between border-t border-outline-variant pt-3 font-body-md text-body-md"
                        >
                            <span class="text-on-surface-variant">Total</span>
                            <span
                                class="font-label-numeric text-label-numeric"
                                >{{ formatNaira(total) }}</span
                            >
                        </div>
                        <div
                            class="rounded-lg border border-primary-fixed-dim bg-primary-fixed/40 p-3.5"
                        >
                            <p
                                class="font-body-sm text-body-sm font-semibold text-on-primary-fixed-variant"
                            >
                                {{ depositPercent }}% Deposit
                            </p>
                            <p
                                class="font-headline-lg text-headline-lg text-primary"
                            >
                                {{ formatNaira(minimumDeposit) }}
                            </p>
                        </div>

                        <button
                            type="button"
                            class="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-primary-container font-headline-sm text-headline-sm text-on-primary transition-all hover:bg-primary active:scale-[0.98] disabled:opacity-50"
                            :disabled="submitting"
                            @click="submit"
                        >
                            <Wallet class="size-4.5" />
                            {{
                                submitting
                                    ? 'Creating…'
                                    : 'Create & proceed to deposit gate'
                            }}
                        </button>
                    </div>
                </aside>
            </div>

            <div class="flex justify-between gap-3">
                <button
                    type="button"
                    class="flex min-h-[44px] items-center gap-2 rounded-lg border border-outline-variant bg-surface-container-lowest px-4 font-body-md text-body-md font-medium text-on-surface transition hover:bg-surface-container-low"
                    @click="step = 1"
                >
                    <ArrowLeft class="size-4" />
                    Back
                </button>
            </div>
        </template>
    </div>
</template>
