<script setup lang="ts">
import { BadgeCheck, Lock, ShieldCheck } from '@lucide/vue';
import QrCodeSvg from '@/components/steadfasttech/QrCodeSvg.vue';
import { formatDate, formatNaira } from '@/lib/format';

defineProps<{
    tagNumber: string | null;
    qrPayload?: string | null;
    issuedAt?: string | null;
    balance?: number;
    pending?: boolean;
}>();
</script>

<template>
    <div
        class="relative overflow-hidden rounded-2xl bg-[#0D1B2A] p-5 text-white shadow-md"
    >
        <div
            class="pointer-events-none absolute -top-12 -right-12 size-40 rounded-full bg-emerald-500/15 blur-xl"
        />
        <div class="relative flex items-start justify-between gap-3">
            <div class="flex items-center gap-3">
                <div
                    class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#C9A227] text-[#0D1B2A]"
                >
                    <ShieldCheck class="size-5" />
                </div>
                <div>
                    <p
                        class="text-[10px] font-semibold tracking-widest text-white/55 uppercase"
                    >
                        Official manifest tag
                    </p>
                    <p
                        class="font-mono text-xl font-bold tracking-wide"
                        :class="tagNumber ? 'text-white' : 'text-white/65'"
                    >
                        {{ tagNumber ?? 'Not issued' }}
                    </p>
                </div>
            </div>
            <span
                class="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold"
                :class="
                    tagNumber
                        ? 'bg-[#C9A227]/20 text-[#F6EBCB]'
                        : 'bg-white/10 text-white/75'
                "
            >
                <BadgeCheck v-if="tagNumber" class="size-3.5" />
                <Lock v-else class="size-3.5" />
                {{ tagNumber ? 'Validated' : 'Locked' }}
            </span>
        </div>

        <div class="relative mt-4 flex items-end justify-between gap-4">
            <div class="space-y-1">
                <p class="text-xs text-white/60">
                    <template v-if="pending">
                        Issued strictly once the 30% deposit floor is cleared.
                    </template>
                    <template v-else-if="issuedAt">
                        Issued {{ formatDate(issuedAt, 'long') }}
                    </template>
                    <template v-else>
                        Sequence allocated on deposit confirmation.
                    </template>
                </p>
                <div v-if="balance !== undefined" class="pt-1">
                    <p class="text-[11px] text-white/55">Unsettled balance</p>
                    <p class="text-lg font-bold text-[#C9A227]">
                        {{ formatNaira(balance) }}
                    </p>
                </div>
            </div>
            <QrCodeSvg v-if="qrPayload" :value="qrPayload" :size="76" />
        </div>
    </div>
</template>
