<script setup lang="ts">
import QRCode from 'qrcode';
import { ref, watchEffect } from 'vue';

const props = withDefaults(
    defineProps<{
        value: string;
        size?: number;
        darkColor?: string;
        lightColor?: string;
    }>(),
    {
        size: 84,
        darkColor: '#0D1B2A',
        lightColor: '#FFFFFF',
    },
);

const svgHtml = ref('');

watchEffect(async () => {
    if (!props.value) {
        svgHtml.value = '';
        return;
    }
    try {
        svgHtml.value = await QRCode.toString(props.value, {
            type: 'svg',
            width: props.size,
            margin: 1,
            color: {
                dark: props.darkColor,
                light: props.lightColor,
            },
        });
    } catch {
        svgHtml.value = '';
    }
});
</script>

<template>
    <div
        v-if="svgHtml"
        class="inline-flex items-center justify-center overflow-hidden rounded-lg bg-white p-1.5 shadow-xs [&>svg]:block [&>svg]:h-full [&>svg]:w-full"
        :style="{ width: `${size}px`, height: `${size}px` }"
        v-html="svgHtml"
    />
</template>
