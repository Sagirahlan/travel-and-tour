import { usePage } from '@inertiajs/vue3';
import { computed } from 'vue';
import type { StaffRole } from '@/types/steadfasttech';

export function useRole() {
    const page = usePage();
    const user = computed(() => page.props.auth?.user ?? null);
    const role = computed<StaffRole>(
        () => (user.value?.role as StaffRole) ?? 'agent',
    );

    const hasRole = (...roles: StaffRole[]) => {
        if (!user.value) {
            return false;
        }
        return role.value === 'admin' || roles.includes(role.value);
    };

    const isManager = computed(() => hasRole('manager'));
    const canEdit = computed(() => hasRole('manager', 'agent'));
    const canRefund = computed(() => hasRole('manager', 'accountant'));
    const canViewAudit = computed(() => hasRole('manager', 'accountant'));

    return {
        user,
        role,
        hasRole,
        isManager,
        canEdit,
        canRefund,
        canViewAudit,
    };
}
