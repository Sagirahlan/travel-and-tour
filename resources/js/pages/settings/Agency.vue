<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import { BadgeCheck } from '@lucide/vue';
import { onMounted, ref } from 'vue';
import { toast } from 'vue-sonner';
import Heading from '@/components/Heading.vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useRole } from '@/composables/useRole';
import { ApiError, api } from '@/lib/api';

defineOptions({
    layout: {
        breadcrumbs: [{ title: 'Agency settings', href: '/settings/agency' }],
    },
});

const { isManager } = useRole();

const loading = ref(true);
const saving = ref(false);
const error = ref<string | null>(null);
const form = ref({
    company_name: '',
    company_address: '',
    company_phone: '',
    company_email: '',
    whatsapp_number: '',
    deposit_percent: 30,
    currency: 'NGN',
});

onMounted(async () => {
    try {
        const data = await api.settings.get();
        form.value = { ...data };
    } catch (err) {
        error.value =
            err instanceof Error ? err.message : 'Unable to load settings.';
    } finally {
        loading.value = false;
    }
});

async function save() {
    saving.value = true;
    error.value = null;
    try {
        const updated = await api.settings.update({
            company_name: form.value.company_name.trim(),
            company_address: form.value.company_address.trim(),
            company_phone: form.value.company_phone.trim(),
            company_email: form.value.company_email.trim(),
            whatsapp_number: form.value.whatsapp_number.trim(),
            deposit_percent: Math.max(
                10,
                Math.min(100, Number(form.value.deposit_percent) || 30),
            ),
        });
        form.value = { ...updated };
        toast.success('Agency settings saved.');
    } catch (err) {
        const apiErr = err as ApiError;
        error.value =
            apiErr.firstError?.() ?? apiErr.message ?? 'Save failed.';
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <Head title="Agency settings" />

    <div class="flex flex-col space-y-6">
        <Heading
            variant="small"
            title="Agency configuration"
            description="Company branding, desk contacts, and mandatory deposit threshold."
        />

        <Skeleton v-if="loading" class="h-64 w-full rounded-xl" />

        <div v-else class="space-y-4">
            <p
                v-if="error"
                class="rounded-md bg-rose-50 p-3 text-xs text-rose-700"
            >
                {{ error }}
            </p>
            <p
                v-if="!isManager"
                class="rounded-md border bg-muted/40 p-3 text-xs text-muted-foreground"
            >
                Settings are managed by an agency manager. Showing read-only
                desk configuration.
            </p>

            <div class="grid gap-1.5">
                <Label>Company name</Label>
                <Input v-model="form.company_name" :disabled="!isManager" />
            </div>
            <div class="grid gap-1.5">
                <Label>Office address</Label>
                <Input v-model="form.company_address" :disabled="!isManager" />
            </div>
            <div class="grid gap-4 sm:grid-cols-2">
                <div class="grid gap-1.5">
                    <Label>Desk phone</Label>
                    <Input v-model="form.company_phone" :disabled="!isManager" />
                </div>
                <div class="grid gap-1.5">
                    <Label>Desk email</Label>
                    <Input
                        v-model="form.company_email"
                        type="email"
                        :disabled="!isManager"
                    />
                </div>
            </div>
            <div class="grid gap-4 sm:grid-cols-2">
                <div class="grid gap-1.5">
                    <Label>WhatsApp number</Label>
                    <Input
                        v-model="form.whatsapp_number"
                        :disabled="!isManager"
                    />
                </div>
                <div class="grid gap-1.5">
                    <Label>Minimum deposit floor (%)</Label>
                    <Input
                        v-model.number="form.deposit_percent"
                        type="number"
                        min="10"
                        max="100"
                        :disabled="!isManager"
                    />
                </div>
            </div>

            <Button v-if="isManager" :disabled="saving" @click="save">
                <BadgeCheck class="mr-1.5 size-4" />
                {{ saving ? 'Saving…' : 'Save agency settings' }}
            </Button>
        </div>
    </div>
</template>
