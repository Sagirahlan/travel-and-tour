<script setup lang="ts">
import { ChevronDown } from '@lucide/vue';

defineProps<{
    expanded: boolean;
    count: number;
}>();

defineEmits<{ toggle: [] }>();
</script>

<template>
    <div class="flex justify-center">
        <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest px-4 py-2 font-body-sm text-body-sm font-semibold text-on-surface transition hover:bg-surface-container-low"
            @click="$emit('toggle')"
        >
            {{ expanded ? 'Show less' : `View all (${count})` }}
            <ChevronDown
                class="size-4 transition-transform"
                :class="{ 'rotate-180': expanded }"
            />
        </button>
    </div>
</template>
