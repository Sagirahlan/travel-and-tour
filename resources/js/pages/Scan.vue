<script setup lang="ts">
import { Head, Link } from '@inertiajs/vue3';
import { Camera, CameraOff, ScanLine } from '@lucide/vue';
import { onBeforeUnmount, ref } from 'vue';
import { api } from '@/lib/api';
import { formatNaira, staffCode } from '@/lib/format';
import type { Booking, Client } from '@/types/steadfasttech';

defineOptions({
    layout: {
        breadcrumbs: [
            { title: 'Dashboard', href: '/dashboard' },
            { title: 'Scan QR', href: '/scan' },
        ],
    },
});

const video = ref<HTMLVideoElement | null>(null);
const cameraActive = ref(false);
const cameraError = ref<string | null>(null);
const manualPayload = ref('');
const resolving = ref(false);
const errorMessage = ref<string | null>(null);
const scannedClient = ref<Client | null>(null);
const scannedBooking = ref<Booking | null>(null);

let stream: MediaStream | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let detector: {
    detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
} | null = null;
let busy = false;

const cameraSupported = (): boolean =>
    typeof window !== 'undefined' && 'BarcodeDetector' in window;

async function startCamera() {
    cameraError.value = null;

    if (!cameraSupported()) {
        cameraError.value =
            'Camera scanning is not supported in this browser. Paste the code below instead.';
        return;
    }

    try {
        stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'environment' },
        });
        if (video.value) {
            video.value.srcObject = stream;
            await video.value.play();
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        detector = new (window as any).BarcodeDetector({
            formats: ['qr_code'],
        });
        cameraActive.value = true;
        void tick();
    } catch {
        cameraError.value =
            'Camera permission was denied or no camera was found.';
        stopCamera();
    }
}

function stopCamera() {
    cameraActive.value = false;
    if (timer) {
        clearTimeout(timer);
        timer = null;
    }
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    if (video.value) {
        video.value.srcObject = null;
    }
}

async function tick() {
    if (!cameraActive.value || !video.value || !detector || busy) {
        return;
    }
    busy = true;
    try {
        const codes = await detector.detect(video.value);
        if (codes.length > 0) {
            const raw = String(codes[0].rawValue ?? '');
            stopCamera();
            await handlePayload(raw);
            return;
        }
    } catch {
        // Ignore transient frame errors and keep scanning.
    } finally {
        busy = false;
    }
    timer = setTimeout(tick, 350);
}

async function handlePayload(raw: string) {
    const payload = raw.trim();
    if (!payload) {
        return;
    }

    resolving.value = true;
    errorMessage.value = null;
    scannedClient.value = null;
    scannedBooking.value = null;

    try {
        const parts = payload.split('|');

        if (
            parts[0] === 'STEADFAST' &&
            (parts[1] === 'CLIENT' || parts[1] === 'BOOKING')
        ) {
            const res = await api.qr.resolve(payload);
            if (res.type === 'client') {
                scannedClient.value = res.data;
            } else {
                scannedBooking.value = res.data;
            }
            return;
        }

        const tag =
            parts[0] === 'STEADFAST' ? (parts[1] ?? '').trim() : payload;
        const res = await api.bookings.list({ search: tag });
        const booking =
            res.data.find((item) => item.tag_number === tag) ?? res.data[0];

        if (!booking) {
            errorMessage.value = `No booking found for ${tag}.`;
            return;
        }
        scannedBooking.value = booking;
    } catch (err) {
        errorMessage.value =
            err instanceof Error
                ? err.message
                : 'Could not resolve this QR code.';
    } finally {
        resolving.value = false;
    }
}

function submitManual() {
    void handlePayload(manualPayload.value);
}

onBeforeUnmount(stopCamera);
</script>

<template>
    <Head title="QR Scanner" />

    <div
        class="mx-auto flex w-full max-w-[1440px] flex-col gap-space-xl p-4 md:p-6"
    >
        <div>
            <h1 class="font-headline-lg text-headline-lg text-on-surface">
                QR Scanner
            </h1>
            <p class="font-body-md text-body-md text-on-surface-variant">
                Scan a client card or manifest tag to open its record.
            </p>
        </div>

        <div class="grid items-start gap-6 lg:grid-cols-12">
            <!-- Camera -->
            <section
                class="rounded-xl border border-outline-variant bg-surface-container-lowest p-5 lg:col-span-7"
            >
                <div
                    class="mb-4 flex items-center justify-between border-b border-outline-variant pb-3"
                >
                    <h2
                        class="font-headline-md text-headline-md text-on-surface"
                    >
                        Camera
                    </h2>
                    <button
                        type="button"
                        class="inline-flex items-center gap-1.5 rounded-lg border border-outline-variant bg-surface-container-low px-3 py-1.5 font-body-sm text-body-sm font-semibold text-on-surface transition hover:bg-surface-container"
                        @click="cameraActive ? stopCamera() : startCamera()"
                    >
                        <CameraOff v-if="cameraActive" class="size-4" />
                        <Camera v-else class="size-4" />
                        {{ cameraActive ? 'Stop' : 'Start camera' }}
                    </button>
                </div>

                <div
                    class="relative flex aspect-video items-center justify-center overflow-hidden rounded-lg border border-outline-variant bg-surface-container-low"
                >
                    <video
                        ref="video"
                        class="h-full w-full object-cover"
                        :class="{ 'opacity-0': !cameraActive }"
                        muted
                        playsinline
                    />
                    <div
                        v-if="!cameraActive"
                        class="absolute inset-0 flex flex-col items-center justify-center gap-2 text-center"
                    >
                        <ScanLine class="size-10 text-on-surface-variant" />
                        <p
                            class="font-body-sm text-body-sm text-on-surface-variant"
                        >
                            Camera is off
                        </p>
                    </div>
                    <div
                        v-else
                        class="pointer-events-none absolute inset-10 rounded-xl border-2 border-primary-fixed-dim/80"
                    />
                </div>

                <p
                    v-if="cameraError"
                    class="text-error mt-3 font-body-sm text-body-sm"
                >
                    {{ cameraError }}
                </p>
            </section>

            <!-- Manual entry + result -->
            <div class="space-y-5 lg:col-span-5">
                <section
                    class="space-y-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-5"
                >
                    <h2
                        class="font-headline-md text-headline-md text-on-surface"
                    >
                        Paste code
                    </h2>
                    <p
                        class="font-body-sm text-body-sm text-on-surface-variant"
                    >
                        Works without a camera.
                    </p>
                    <div class="flex gap-2">
                        <input
                            v-model="manualPayload"
                            placeholder="STEADFAST|CLIENT|… or tag number"
                            class="h-10 flex-1 rounded-lg border border-outline-variant bg-surface-container-lowest px-3 font-body-sm text-body-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary-container focus:ring-1 focus:ring-primary-container focus:outline-none"
                            @keyup.enter="submitManual"
                        />
                        <button
                            type="button"
                            class="rounded-lg bg-primary-container px-4 font-body-sm text-body-sm font-semibold text-on-primary transition hover:bg-primary disabled:opacity-50"
                            :disabled="resolving"
                            @click="submitManual"
                        >
                            Resolve
                        </button>
                    </div>
                </section>

                <p
                    v-if="resolving"
                    class="font-body-sm text-body-sm text-on-surface-variant"
                >
                    Resolving…
                </p>
                <p
                    v-else-if="errorMessage"
                    class="border-error/30 rounded-lg border bg-error-container/40 p-3 font-body-sm text-body-sm text-on-error-container"
                >
                    {{ errorMessage }}
                </p>

                <!-- Client result -->
                <section
                    v-if="scannedClient"
                    class="space-y-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-5"
                >
                    <div class="flex items-center justify-between">
                        <p
                            class="font-label-caption text-label-caption tracking-wider text-on-surface-variant uppercase"
                        >
                            Client record
                        </p>
                        <span
                            class="rounded-full bg-primary-fixed px-2.5 py-0.5 font-label-tag text-label-tag text-on-primary-fixed-variant"
                        >
                            MATCHED
                        </span>
                    </div>
                    <div>
                        <p
                            class="font-headline-md text-headline-md text-on-surface"
                        >
                            {{ scannedClient.name }}
                        </p>
                        <p
                            class="font-body-sm text-body-sm text-on-surface-variant"
                        >
                            {{ scannedClient.phone }}
                            <template v-if="scannedClient.nin">
                                · NIN {{ scannedClient.nin }}
                            </template>
                            <template v-else>
                                · {{ scannedClient.id_type }}
                                {{ scannedClient.id_number }}
                            </template>
                        </p>
                        <p
                            class="mt-1 font-label-tag text-label-tag text-on-surface-variant"
                        >
                            Desk {{ staffCode(scannedClient.staff?.id) }} ·
                            {{ scannedClient.booking_count }} booking(s)
                        </p>
                    </div>
                    <div
                        class="flex items-center justify-between border-t border-outline-variant pt-3"
                    >
                        <span
                            class="font-label-numeric text-label-numeric text-tertiary"
                        >
                            {{ formatNaira(scannedClient.outstanding) }}
                            outstanding
                        </span>
                        <Link
                            :href="`/clients/${scannedClient.id}`"
                            class="rounded-lg bg-primary-container px-3 py-1.5 font-body-sm text-body-sm font-semibold text-on-primary hover:bg-primary"
                        >
                            Open record →
                        </Link>
                    </div>
                </section>

                <!-- Booking result -->
                <section
                    v-if="scannedBooking"
                    class="space-y-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-5"
                >
                    <div class="flex items-center justify-between">
                        <p
                            class="font-label-caption text-label-caption tracking-wider text-on-surface-variant uppercase"
                        >
                            Booking record
                        </p>
                        <span
                            class="rounded border border-outline-variant bg-surface-container-low px-2 py-0.5 font-label-tag text-label-tag text-on-surface"
                        >
                            {{
                                scannedBooking.tag_number ??
                                scannedBooking.reference
                            }}
                        </span>
                    </div>
                    <div>
                        <p
                            class="font-headline-md text-headline-md text-on-surface"
                        >
                            {{ scannedBooking.client.name }}
                        </p>
                        <p
                            class="font-body-sm text-body-sm text-on-surface-variant"
                        >
                            {{ scannedBooking.package.name }} ·
                            {{ scannedBooking.travellers_count }} Pax ·
                            {{ scannedBooking.status_label }}
                        </p>
                    </div>
                    <div
                        class="flex items-center justify-between border-t border-outline-variant pt-3"
                    >
                        <span
                            class="font-label-numeric text-label-numeric text-tertiary"
                        >
                            {{ formatNaira(scannedBooking.balance) }} balance
                        </span>
                        <Link
                            :href="`/bookings/${scannedBooking.id}`"
                            class="rounded-lg bg-primary-container px-3 py-1.5 font-body-sm text-body-sm font-semibold text-on-primary hover:bg-primary"
                        >
                            Open booking →
                        </Link>
                    </div>
                </section>
            </div>
        </div>
    </div>
</template>
