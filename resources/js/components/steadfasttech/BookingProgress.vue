<script setup lang="ts">
import { computed } from 'vue';
import { formatNaira, percent } from '@/lib/format';
import type { Booking } from '@/types/steadfasttech';

const props = withDefaults(
    defineProps<{
        booking: Booking;
        showLabels?: boolean;
    }>(),
    {
        showLabels: true,
    },
);

const progress = computed(
    () =>
        props.booking.progress_percent ??
        percent(props.booking.amount_paid, props.booking.total_amount),
);
</script>

<template>
    <div class="space-y-2">
        <div
            v-if="showLabels"
            class="flex items-end justify-between gap-4 text-sm"
        >
            <div>
                <p class="text-xs text-muted-foreground">Settled</p>
                <p class="font-semibold text-foreground">
                    {{ formatNaira(booking.amount_paid) }}
                </p>
            </div>
            <div class="text-right">
                <p class="text-xs text-muted-foreground">Balance</p>
                <p
                    class="font-semibold"
                    :class="
                        booking.balance > 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                    "
                >
                    {{ formatNaira(booking.balance) }}
                </p>
            </div>
        </div>

        <div class="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
                class="h-full rounded-full transition-all"
                :class="
                    progress >= 100
                        ? 'bg-slate-900 dark:bg-emerald-400'
                        : booking.deposit_paid
                          ? 'bg-emerald-600'
                          : 'bg-amber-500'
                "
                :style="{ width: `${Math.min(100, Math.max(0, progress))}%` }"
            />
        </div>

        <div
            class="flex items-center justify-between text-xs text-muted-foreground"
        >
            <span>
                {{ progress }}% of
                {{ formatNaira(booking.total_amount, { compact: true }) }}
            </span>
            <span
                :class="
                    booking.deposit_paid
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-400'
                "
            >
                {{
                    booking.deposit_paid
                        ? 'Deposit floor cleared'
                        : `${booking.deposit_percent}% deposit required`
                }}
            </span>
        </div>
    </div>
</template>
