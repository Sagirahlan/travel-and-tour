import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  Chip,
  ErrorView,
  Input,
  PageHeader,
  Screen,
  Skeleton,
} from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';
import { ApiError, api } from '@/src/lib/api';
import { colors, spacing } from '@/src/theme';
import type { Airline, AirlineFeeType, CabinClass, Hotel, HotelFeeType } from '@/src/types';

type PartnerTab = 'hotels' | 'airlines';

const hotelFeeOptions: { label: string; value: HotelFeeType }[] = [
  { label: 'Per night', value: 'per_night' },
  { label: 'Per booking', value: 'per_booking' },
  { label: '% of package', value: 'percentage' },
];

const airlineFeeOptions: { label: string; value: AirlineFeeType }[] = [
  { label: 'Per passenger', value: 'per_passenger' },
  { label: 'Per booking', value: 'per_booking' },
  { label: '% of package', value: 'percentage' },
];

interface FormState {
  name: string;
  city: string;
  country: string;
  star_rating: string;
  iata_code: string;
  fee_type: HotelFeeType | AirlineFeeType;
  fee_amount: string;
  contact_phone: string;
  class_fees: Record<CabinClass, string>;
}

const emptyForm: FormState = {
  name: '',
  city: '',
  country: '',
  star_rating: '3',
  iata_code: '',
  fee_type: 'per_night',
  fee_amount: '',
  contact_phone: '',
  class_fees: { economy: '', premium_economy: '', business: '', first: '' },
};

export default function PartnerEditorScreen() {
  const params = useLocalSearchParams<{ id?: string; type?: string }>();
  const partnerId = params.id ? Number(params.id) : null;
  const isEdit = partnerId !== null;
  const tab: PartnerTab = params.type === 'airlines' ? 'airlines' : 'hotels';
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { hasRole } = useAuth();
  const canManage = hasRole('manager');

  const existing = useQuery<Hotel | Airline | undefined>({
    queryKey: [tab, partnerId],
    queryFn: () =>
      tab === 'hotels'
        ? api.hotels.list().then((list) => list.find((h) => h.id === partnerId))
        : api.airlines.list().then((list) => list.find((a) => a.id === partnerId)),
    enabled: isEdit && Number.isFinite(partnerId),
  });

  const [form, setForm] = useState<FormState>(emptyForm);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const partner = existing?.data;
    if (!partner) return;
    if (tab === 'hotels') {
      const hotel = partner as import('@/src/types').Hotel;
      setForm({
        name: hotel.name,
        city: hotel.city,
        country: hotel.country,
        star_rating: String(hotel.star_rating),
        iata_code: '',
        fee_type: hotel.fee_type,
        fee_amount: String(hotel.fee_amount),
        contact_phone: hotel.contact_phone ?? '',
        class_fees: form.class_fees,
      });
    } else {
      const airline = partner as import('@/src/types').Airline;
      const classFees = { economy: '', premium_economy: '', business: '', first: '' } as Record<CabinClass, string>;
      for (const cls of airline.classes ?? []) {
        classFees[cls.class as CabinClass] = cls.fee_amount === null ? '' : String(cls.fee_amount);
      }
      setForm({
        name: airline.name,
        city: '',
        country: airline.country,
        star_rating: '3',
        iata_code: airline.iata_code,
        fee_type: airline.fee_type,
        fee_amount: String(airline.fee_amount),
        contact_phone: '',
        class_fees: classFees,
      });
    }
  }, [existing?.data?.id, tab]);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const numeric = (value: string) => Number(value.replace(/[^\d.]/g, '')) || 0;

  const save = useMutation({
    mutationFn: async () => {
      if (tab === 'hotels') {
        const payload = {
          name: form.name.trim(),
          city: form.city.trim(),
          country: form.country.trim(),
          star_rating: Math.min(5, Math.max(1, Math.round(numeric(form.star_rating) || 3))),
          fee_type: form.fee_type as HotelFeeType,
          fee_amount: numeric(form.fee_amount),
          contact_phone: form.contact_phone.trim() || null,
        };
        return isEdit && partnerId
          ? api.hotels.update(partnerId, payload)
          : api.hotels.create(payload);
      }
      const classFees = (['economy', 'premium_economy', 'business', 'first'] as CabinClass[]).map(
        (cls) => ({
          class: cls,
          fee_amount: form.class_fees[cls].trim() === '' ? null : numeric(form.class_fees[cls]),
        }),
      );
      const economyFee = classFees.find((c) => c.class === 'economy')?.fee_amount;
      const payload = {
        name: form.name.trim(),
        iata_code: form.iata_code.trim().toUpperCase(),
        country: form.country.trim(),
        fee_type: form.fee_type as AirlineFeeType,
        fee_amount: economyFee ?? numeric(form.fee_amount),
        classes: classFees,
      };
      return isEdit && partnerId
        ? api.airlines.update(partnerId, payload)
        : api.airlines.create(payload);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['hotels'] });
      await queryClient.invalidateQueries({ queryKey: ['airlines'] });
      toast.showToast(
        tab === 'hotels'
          ? isEdit ? 'Hotel updated.' : 'Hotel registered.'
          : isEdit ? 'Airline updated.' : 'Airline registered.',
        'success',
      );
      router.back();
    },
    onError: (err) => {
      const apiError = err as ApiError;
      setError(apiError.firstError?.() ?? apiError.message ?? 'Could not save the partner.');
    },
  });

  if (!canManage) {
    return (
      <Screen bottomSpace={spacing.xxxl}>
        <PageHeader title="Not allowed" eyebrow="Access" onBack={() => router.back()} />
        <ErrorView message="Only managers can register or edit hotels and airlines." />
      </Screen>
    );
  }

  const feeOptions = tab === 'hotels' ? hotelFeeOptions : airlineFeeOptions;
  const isHotel = tab === 'hotels';
  const saveLabel = isEdit
    ? isHotel ? 'Save hotel' : 'Save airline'
    : isHotel ? 'Register hotel' : 'Register airline';

  return (
    <Screen keyboard bottomSpace={spacing.xxxl}>
      <PageHeader
        title={isEdit ? 'Edit partner' : 'New partner'}
        eyebrow={isHotel ? 'Hotels' : 'Airlines'}
        subtitle={isHotel
          ? 'Register a hotel and the fee it charges.'
          : 'Register an airline and the fee it charges.'}
        onBack={() => router.back()}
      />

      {isEdit && existing.isError ? (
        <ErrorView
          message={(existing.error as Error)?.message ?? 'Could not load the partner.'}
          onRetry={() => void existing.refetch()}
        />
      ) : isEdit && existing.isLoading ? (
        <Skeleton height={320} radius={spacing.lg} />
      ) : (
        <Card style={{ gap: spacing.md }}>
          <AppText variant="eyebrow">{isHotel ? 'Hotel details' : 'Airline details'}</AppText>

          <Input
            label={isHotel ? 'Hotel name' : 'Airline name'}
            value={form.name}
            onChangeText={(v) => update('name', v)}
            placeholder={isHotel ? 'e.g. Swissotel Al Maqam' : 'e.g. Emirates'}
          />

          {isHotel ? (
            <View style={styles.grid}>
              <Input
                label="City"
                value={form.city}
                onChangeText={(v) => update('city', v)}
                placeholder="e.g. Makkah"
              />
              <Input
                label="Star rating (1-5)"
                value={form.star_rating}
                onChangeText={(v) => update('star_rating', v)}
                keyboardType="number-pad"
                placeholder="3"
              />
            </View>
          ) : (
            <View style={styles.grid}>
              <Input
                label="IATA code"
                value={form.iata_code}
                onChangeText={(v) => update('iata_code', v.toUpperCase().slice(0, 3))}
                placeholder="e.g. EK"
                autoCapitalize="characters"
              />
            </View>
          )}

          <Input
            label="Country"
            value={form.country}
            onChangeText={(v) => update('country', v)}
            placeholder="e.g. Saudi Arabia"
          />

          {isHotel ? (
            <Input
              label="Contact phone (optional)"
              value={form.contact_phone}
              onChangeText={(v) => update('contact_phone', v)}
              keyboardType="phone-pad"
              placeholder="e.g. +966 12 550 0000"
            />
          ) : null}

          <View style={{ gap: spacing.sm }}>
            <AppText variant="label" color={colors.inkSoft}>
              Fee type
            </AppText>
            <View style={styles.chipRow}>
              {feeOptions.map((option) => (
                <Chip
                  key={option.value}
                  label={option.label}
                  selected={form.fee_type === option.value}
                  onPress={() => update('fee_type', option.value)}
                />
              ))}
            </View>
          </View>

          {isHotel ? (
            <Input
              label={form.fee_type === 'percentage' ? 'Fee amount (%)' : 'Fee amount'}
              value={form.fee_amount}
              onChangeText={(v) => update('fee_amount', v)}
              keyboardType="decimal-pad"
              placeholder={form.fee_type === 'percentage' ? 'e.g. 5' : 'e.g. 45000'}
            />
          ) : (
            <View style={{ gap: spacing.sm }}>
              <AppText variant="label" color={colors.inkSoft}>
                Cabin class fees (leave blank if not offered)
              </AppText>
              <View style={styles.grid}>
                <Input
                  label="Economy"
                  value={form.class_fees.economy}
                  onChangeText={(v) => update('class_fees', { ...form.class_fees, economy: v })}
                  keyboardType="decimal-pad"
                  placeholder="e.g. 85000"
                />
                <Input
                  label="Premium Economy"
                  value={form.class_fees.premium_economy}
                  onChangeText={(v) => update('class_fees', { ...form.class_fees, premium_economy: v })}
                  keyboardType="decimal-pad"
                  placeholder="e.g. 115000"
                />
              </View>
              <View style={styles.grid}>
                <Input
                  label="Business"
                  value={form.class_fees.business}
                  onChangeText={(v) => update('class_fees', { ...form.class_fees, business: v })}
                  keyboardType="decimal-pad"
                  placeholder="e.g. 210000"
                />
                <Input
                  label="First"
                  value={form.class_fees.first}
                  onChangeText={(v) => update('class_fees', { ...form.class_fees, first: v })}
                  keyboardType="decimal-pad"
                  placeholder="e.g. 340000"
                />
              </View>
            </View>
          )}

          {error ? <AppText variant="caption" color={colors.coral}>{error}</AppText> : null}

          <Button
            label={saveLabel}
            onPress={() => save.mutate()}
            loading={save.isPending}
            size="lg"
          />
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', gap: spacing.md },
  gridItem: { flex: 1 },
  chipRow: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
});
