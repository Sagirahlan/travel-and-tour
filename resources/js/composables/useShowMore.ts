import type { Ref } from 'vue';
import { computed, ref } from 'vue';

/**
 * Collapse a long list to a few items until the user presses "View all".
 */
export function useShowMore<T>(items: Ref<T[]>, limit = 4) {
    const expanded = ref(false);

    const visibleItems = computed(() =>
        expanded.value ? items.value : items.value.slice(0, limit),
    );
    const hasMore = computed(() => items.value.length > limit);
    const hiddenCount = computed(() => Math.max(0, items.value.length - limit));

    function toggle() {
        expanded.value = !expanded.value;
    }

    return { expanded, visibleItems, hasMore, hiddenCount, toggle };
}
