<script setup lang="ts">
import {
    Briefcase,
    Compass,
    Heart,
    Landmark,
    MoonStar,
    Sun,
} from '@lucide/vue';
import { computed } from 'vue';

const props = defineProps<{
    code?: string;
    class?: string;
}>();

const IconComponent = computed(() => {
    const map: Record<string, typeof Compass> = {
        UMR: MoonStar,
        HAJ: Landmark,
        SAF: Compass,
        HON: Heart,
        HOL: Sun,
        COR: Briefcase,
    };
    return map[props.code?.toUpperCase() ?? ''] ?? Compass;
});
</script>

<template>
    <component :is="IconComponent" :class="props.class ?? 'size-5'" />
</template>
