import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  Chip,
  ErrorView,
  Input,
  PageHeader,
  Screen,
  SegmentedControl,
  Skeleton,
} from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';
import { ApiError, api } from '@/src/lib/api';
import { colors, spacing } from '@/src/theme';
import type { PackageTypePayload } from '@/src/types';

interface FormState {
  name: string;
  code: string;
  country: string;
  airline_id: number | null;
  hotel_id: number | null;
  trip_type: 'one_way' | 'round_trip' | null;
  tagline: string;
  description: string;
  base_price: string;
  low_season_multiplier: string;
  high_season_multiplier: string;
  peak_season_multiplier: string;
  slot_limit: string;
  duration_days: string;
  is_active: boolean;
}

const emptyForm: FormState = {
  name: '',
  code: '',
  country: '',
  airline_id: null,
  hotel_id: null,
  trip_type: null,
  tagline: '',
  description: '',
  base_price: '',
  low_season_multiplier: '0.90',
  high_season_multiplier: '1.15',
  peak_season_multiplier: '1.30',
  slot_limit: '',
  duration_days: '',
  is_active: true,
};

export default function PackageEditorScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const packageId = id ? Number(id) : null;
  const isEdit = packageId !== null;
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { hasRole } = useAuth();
  const canManage = hasRole('manager');

  const existing = useQuery({
    queryKey: ['package-type', packageId],
    queryFn: () => api.packageTypes.get(packageId!),
    enabled: isEdit && Number.isFinite(packageId),
  });

  const airlines = useQuery({ queryKey: ['airlines'], queryFn: () => api.airlines.list() });
  const hotels = useQuery({ queryKey: ['hotels'], queryFn: () => api.hotels.list() });

  const [form, setForm] = useState<FormState>(emptyForm);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!existing?.data) return;
    const pkg = existing.data;
    setForm({
      name: pkg.name,
      code: pkg.code,
      country: pkg.country,
      airline_id: pkg.airline_id ?? null,
      hotel_id: pkg.hotel_id ?? null,
      trip_type: pkg.trip_type ?? null,
      tagline: pkg.tagline,
      description: pkg.description,
      base_price: String(pkg.base_price),
      low_season_multiplier: String(pkg.low_season_multiplier),
      high_season_multiplier: String(pkg.high_season_multiplier),
      peak_season_multiplier: String(pkg.peak_season_multiplier),
      slot_limit: String(pkg.slot_limit),
      duration_days: String(pkg.duration_days),
      is_active: pkg.is_active,
    });
  }, [existing?.data?.id]);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const numeric = (value: string) => Number(value.replace(/[^\d.]/g, '')) || 0;

  const save = useMutation({
    mutationFn: async () => {
      const payload: PackageTypePayload = {
        name: form.name.trim(),
        code: form.code.trim().toUpperCase(),
        country: form.country.trim(),
        airline_id: form.airline_id,
        hotel_id: form.hotel_id,
        trip_type: form.trip_type,
        tagline: form.tagline.trim(),
        description: form.description.trim(),
        base_price: numeric(form.base_price),
        low_season_multiplier: numeric(form.low_season_multiplier),
        high_season_multiplier: numeric(form.high_season_multiplier),
        peak_season_multiplier: numeric(form.peak_season_multiplier),
        slot_limit: Math.round(numeric(form.slot_limit)),
        duration_days: Math.round(numeric(form.duration_days)),
        is_active: form.is_active,
      };
      return isEdit && packageId
        ? api.packageTypes.update(packageId, payload)
        : api.packageTypes.create(payload);
    },
    onSuccess: async (_result, _variables) => {
      await queryClient.invalidateQueries({ queryKey: ['package-types'] });
      toast.showToast(isEdit ? 'Package updated.' : 'Package added to the catalog.', 'success');
      router.back();
    },
    onError: (err) => {
      const apiError = err as ApiError;
      setError(apiError.firstError() ?? apiError.message ?? 'Could not save the package.');
    },
  });

  const remove = useMutation({
    mutationFn: () => api.packageTypes.remove(packageId!),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['package-types'] });
      toast.showToast('Package deleted.', 'success');
      router.back();
    },
    onError: (err) => {
      const apiError = err as ApiError;
      setError(apiError.firstError() ?? apiError.message ?? 'Could not delete the package.');
    },
  });

  const confirmDelete = () => {
    Alert.alert(
      'Delete package',
      'Remove ' + form.name + ' from the catalog? This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => remove.mutate() },
      ],
    );
  };

  const submit = () => {
    setError(null);
    if (!form.name.trim() || !form.country.trim() || !form.tagline.trim() || !form.description.trim()) {
      setError('Name, country, tagline and description are required.');
      return;
    }
    if (!/^[A-Za-z]{3}$/.test(form.code.trim())) {
      setError('The code must be exactly 3 letters (e.g. DXB).');
      return;
    }
    if (numeric(form.base_price) < 1000) {
      setError('The base price must be at least ₦1,000.');
      return;
    }
    if (numeric(form.slot_limit) < 1 || numeric(form.duration_days) < 1) {
      setError('Slot limit and duration must be at least 1.');
      return;
    }
    save.mutate();
  };

  if (!canManage) {
    return (
      <Screen>
        <PageHeader
          title={isEdit ? 'Edit package' : 'New package'}
          eyebrow="Catalog"
          onBack={() => router.back()}
        />
        <ErrorView message="Only managers can add, edit or delete travel packages." />
      </Screen>
    );
  }

  if (isEdit && existing.isLoading) {
    return (
      <Screen>
        <PageHeader title="Edit package" eyebrow="Catalog" onBack={() => router.back()} />
        <Skeleton height={220} radius={16} />
      </Screen>
    );
  }

  if (isEdit && (existing.isError || !existing.data)) {
    return (
      <Screen>
        <PageHeader title="Edit package" eyebrow="Catalog" onBack={() => router.back()} />
        <ErrorView
          message={(existing.error as Error)?.message ?? 'Package not found.'}
          onRetry={() => void existing.refetch()}
        />
      </Screen>
    );
  }

  return (
    <Screen keyboard bottomSpace={spacing.xxxl}>
      <PageHeader
        title={isEdit ? 'Edit package' : 'New package'}
        eyebrow="Catalog & pricing"
        subtitle={
          isEdit
            ? 'Update rates, quotas and visibility for this package.'
            : 'Add a destination package to the booking catalog.'
        }
        onBack={() => router.back()}
      />

      <Card style={{ gap: spacing.md }}>
        <Input
          label="Package name"
          required
          value={form.name}
          onChangeText={(value) => update('name', value)}
          placeholder="e.g. Dubai Explorer"
        />
        <View style={styles.row}>
          <Input
            label="Code"
            required
            value={form.code}
            onChangeText={(value) => update('code', value.toUpperCase().slice(0, 3))}
            placeholder="DXB"
            autoCapitalize="characters"
            hint="3 letters"
            containerStyle={{ flex: 1 }}
          />
          <Input
            label="Country"
            required
            value={form.country}
            onChangeText={(value) => update('country', value)}
            placeholder="United Arab Emirates"
            containerStyle={{ flex: 2 }}
          />
        </View>
        <Input
          label="Tagline"
          required
          value={form.tagline}
          onChangeText={(value) => update('tagline', value)}
          placeholder="Skyscrapers, souks and desert gold"
        />
        <Input
          label="Description"
          required
          value={form.description}
          onChangeText={(value) => update('description', value)}
          placeholder="What is included in this package?"
          multiline
        />
      </Card>

      <Card style={{ gap: spacing.md }}>
        <AppText variant="h3">Travel details</AppText>
        <AppText variant="caption">
          Defaults for new bookings; staff can change them per customer.
        </AppText>
        <View>
          <AppText variant="caption">Trip type</AppText>
          <SegmentedControl
            options={[
              { label: 'Round trip', value: 'round_trip' as const },
              { label: 'One way', value: 'one_way' as const },
              { label: 'Not set', value: 'none' as const },
            ]}
            value={form.trip_type ?? 'none'}
            onChange={(value) => update('trip_type', value === 'none' ? null : value)}
            style={{ marginTop: spacing.sm }}
          />
        </View>
        <View>
          <AppText variant="caption">Airline</AppText>
          <View style={styles.chipWrap}>
            {(airlines.data ?? []).map((a) => (
              <Chip
                key={a.id}
                label={a.name}
                selected={form.airline_id === a.id}
                onPress={() => update('airline_id', form.airline_id === a.id ? null : a.id)}
              />
            ))}
          </View>
        </View>
        <View>
          <AppText variant="caption">Hotel</AppText>
          <View style={styles.chipWrap}>
            {(hotels.data ?? []).map((h) => (
              <Chip
                key={h.id}
                label={h.city ? h.name + ' · ' + h.city : h.name}
                selected={form.hotel_id === h.id}
                onPress={() => update('hotel_id', form.hotel_id === h.id ? null : h.id)}
              />
            ))}
          </View>
        </View>
      </Card>

      <Card style={{ gap: spacing.md }}>
        <Input
          label="Base price per traveller"
          required
          value={form.base_price}
          onChangeText={(value) => update('base_price', value.replace(/[^\d]/g, ''))}
          keyboardType="numeric"
          prefix="₦"
        />
        <View style={styles.row}>
          <Input
            label="Low season ×"
            value={form.low_season_multiplier}
            onChangeText={(value) => update('low_season_multiplier', value)}
            keyboardType="numeric"
            containerStyle={{ flex: 1 }}
          />
          <Input
            label="High season ×"
            value={form.high_season_multiplier}
            onChangeText={(value) => update('high_season_multiplier', value)}
            keyboardType="numeric"
            containerStyle={{ flex: 1 }}
          />
          <Input
            label="Peak season ×"
            value={form.peak_season_multiplier}
            onChangeText={(value) => update('peak_season_multiplier', value)}
            keyboardType="numeric"
            containerStyle={{ flex: 1 }}
          />
        </View>
        <View style={styles.row}>
          <Input
            label="Slot limit"
            required
            value={form.slot_limit}
            onChangeText={(value) => update('slot_limit', value.replace(/[^\d]/g, ''))}
            keyboardType="numeric"
            containerStyle={{ flex: 1 }}
          />
          <Input
            label="Duration (days)"
            required
            value={form.duration_days}
            onChangeText={(value) => update('duration_days', value.replace(/[^\d]/g, ''))}
            keyboardType="numeric"
            containerStyle={{ flex: 1 }}
          />
        </View>

        <Button
          label={form.is_active ? 'Status: Active' : 'Status: Hidden'}
          variant={form.is_active ? 'secondary' : 'ghost'}
          onPress={() => update('is_active', !form.is_active)}
        />
      </Card>

      {error ? (
        <Card style={styles.errorCard}>
          <AppText variant="caption" color={colors.coral}>
            {error}
          </AppText>
        </Card>
      ) : null}

      <Button
        label={isEdit ? 'Save changes' : 'Add package to catalog'}
        loading={save.isPending}
        onPress={submit}
      />

      {isEdit ? (
        <Button
          label="Delete package"
          variant="danger"
          icon={Trash2}
          loading={remove.isPending}
          onPress={confirmDelete}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  errorCard: { borderColor: colors.coral },
});
