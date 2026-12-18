<script setup lang="ts">
import { computed } from 'vue';
import { statusMeta, titleCase } from '@/lib/format';

const props = defineProps<{
    status: string;
    size?: 'sm' | 'md';
}>();

const meta = computed(
    () =>
        statusMeta[props.status] ?? {
            label: titleCase(props.status),
            classes: 'bg-muted text-muted-foreground border-border',
        },
);
</script>

<template>
    <span
        class="inline-flex items-center gap-1.5 rounded-full border font-semibold whitespace-nowrap"
        :class="[
            meta.classes,
            size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-0.5 text-xs',
        ]"
    >
        <span class="size-1.5 rounded-full bg-current opacity-80" />
        {{ meta.label }}
    </span>
</template>
