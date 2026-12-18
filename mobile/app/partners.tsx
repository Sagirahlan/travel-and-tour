import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { BedDouble, Pencil, Plane, Plus, Trash2 } from 'lucide-react-native';
import React, { useState } from 'react';
import { Alert, RefreshControl, StyleSheet, View } from 'react-native';

import { TrustRow } from '@/src/components/patterns';
import {
  AppText,
  Badge,
  Card,
  EmptyState,
  ErrorView,
  IconButton,
  PageHeader,
  Screen,
  SegmentedControl,
  Skeleton,
} from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';
import { api } from '@/src/lib/api';
import { formatNaira } from '@/src/lib/format';
import { colors, radius, spacing } from '@/src/theme';

type PartnerTab = 'hotels' | 'airlines';

export default function PartnersScreen() {
  const router = useRouter();
  const { hasRole } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const canManage = hasRole('manager');
  const [tab, setTab] = useState<PartnerTab>('hotels');

  const hotels = useQuery({
    queryKey: ['hotels'],
    queryFn: api.hotels.list,
  });
  const airlines = useQuery({
    queryKey: ['airlines'],
    queryFn: api.airlines.list,
  });

  const removeHotel = useMutation({
    mutationFn: (id: number) => api.hotels.remove(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['hotels'] });
      toast.showToast('Hotel deleted.', 'success');
    },
    onError: (error) => {
      toast.showToast(error instanceof Error ? error.message : 'Could not delete the hotel.', 'error');
    },
  });

  const removeAirline = useMutation({
    mutationFn: (id: number) => api.airlines.remove(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['airlines'] });
      toast.showToast('Airline deleted.', 'success');
    },
    onError: (error) => {
      toast.showToast(error instanceof Error ? error.message : 'Could not delete the airline.', 'error');
    },
  });

  const confirmDelete = (kind: PartnerTab, id: number, name: string) => {
    Alert.alert(
      kind === 'hotels' ? 'Delete hotel' : 'Delete airline',
      'Remove ' + name + ' from the directory?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => (kind === 'hotels' ? removeHotel : removeAirline).mutate(id),
        },
      ],
    );
  };

  const activeQuery = tab === 'hotels' ? hotels : airlines;
  const items = activeQuery.data ?? [];

  return (
    <Screen
      bottomSpace={spacing.xxxl}
      refreshControl={
        <RefreshControl
          refreshing={activeQuery.isRefetching}
          onRefresh={() => void activeQuery.refetch()}
          tintColor={colors.emerald}
          colors={[colors.emerald]}
        />
      }>
      <PageHeader
        title="Hotels & airlines"
        eyebrow="Travel partners"
        subtitle="Hotels and airlines."
        onBack={() => router.back()}
        right={
          canManage ? (
            <IconButton
              icon={Plus}
              variant="dark"
              accessibilityLabel="New partner"
              onPress={() => router.push(`/partners/edit?type=${tab}` as never)}
            />
          ) : null
        }
      />

      <SegmentedControl<PartnerTab>
        options={[
          { label: 'Hotels', value: 'hotels' },
          { label: 'Airlines', value: 'airlines' },
        ]}
        value={tab}
        onChange={setTab}
      />

      {activeQuery.isError ? (
        <ErrorView
          message={(activeQuery.error as Error)?.message ?? 'Could not load partners.'}
          onRetry={() => void activeQuery.refetch()}
        />
      ) : activeQuery.isLoading ? (
        <View style={{ gap: spacing.md }}>
          <Skeleton height={96} radius={radius.lg} />
          <Skeleton height={96} radius={radius.lg} />
          <Skeleton height={96} radius={radius.lg} />
        </View>
      ) : items.length === 0 ? (
        <EmptyState
          icon={tab === 'hotels' ? BedDouble : Plane}
          title={tab === 'hotels' ? 'No hotels registered' : 'No airlines registered'}
          message={
            canManage
              ? 'Tap + to register a partner and set their fee.'
              : 'Registered partners will appear here once added.'
          }
        />
      ) : (
        <View style={{ gap: spacing.md }}>
          {tab === 'hotels'
            ? hotels.data!.map((hotel) => (
                <Card key={hotel.id} style={styles.rowCard}>
                  <View style={styles.rowHead}>
                    <View style={styles.iconBox}>
                      <BedDouble size={20} color={colors.emerald} strokeWidth={2.1} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={styles.titleRow}>
                        <AppText variant="h3">{hotel.name}</AppText>
                        <Badge label={'\u2605'.repeat(hotel.star_rating)} tone="gold" size="sm" />
                      </View>
                      <AppText variant="caption">
                        {hotel.city}, {hotel.country}
                      </AppText>
                    </View>
                    {canManage ? (
                      <View style={styles.adminRow}>
                        <IconButton
                          icon={Pencil}
                          size={34}
                          variant="glass"
                          accessibilityLabel={`Edit ${hotel.name}`}
                          onPress={() => router.push(`/partners/edit?id=${hotel.id}&type=hotels`)}
                        />
                        <IconButton
                          icon={Trash2}
                          size={34}
                          variant="glass"
                          accessibilityLabel={`Delete ${hotel.name}`}
                          onPress={() => confirmDelete('hotels', hotel.id, hotel.name)}
                        />
                      </View>
                    ) : null}
                  </View>
                  <View style={styles.feeRow}>
                    <AppText variant="caption">Partner fee</AppText>
                    <AppText variant="h3" color={colors.emeraldDeep}>
                      {hotel.fee_type === 'percentage'
                        ? `${hotel.fee_amount}% of package`
                        : `${formatNaira(hotel.fee_amount)} · ${hotel.fee_label.toLowerCase()}`}
                    </AppText>
                  </View>
                </Card>
              ))
            : airlines.data!.map((airline) => (
                <Card key={airline.id} style={styles.rowCard}>
                  <View style={styles.rowHead}>
                    <View style={styles.iconBox}>
                      <Plane size={20} color={colors.blue} strokeWidth={2.1} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={styles.titleRow}>
                        <AppText variant="h3">{airline.name}</AppText>
                        <Badge label={airline.iata_code} tone="navy" mono size="sm" />
                      </View>
                      <AppText variant="caption">{airline.country}</AppText>
                    </View>
                    {canManage ? (
                      <View style={styles.adminRow}>
                        <IconButton
                          icon={Pencil}
                          size={34}
                          variant="glass"
                          accessibilityLabel={`Edit ${airline.name}`}
                          onPress={() => router.push(`/partners/edit?id=${airline.id}&type=airlines`)}
                        />
                        <IconButton
                          icon={Trash2}
                          size={34}
                          variant="glass"
                          accessibilityLabel={`Delete ${airline.name}`}
                          onPress={() => confirmDelete('airlines', airline.id, airline.name)}
                        />
                      </View>
                    ) : null}
                  </View>
                  <View style={styles.classRows}>
                    {airline.classes.map((cls) => (
                      <View key={cls.class} style={styles.classRow}>
                        <AppText variant="caption">{cls.label}</AppText>
                        <AppText
                          variant="bodyStrong"
                          color={cls.fee_amount === null ? colors.muted : colors.emeraldDeep}>
                          {cls.fee_amount === null
                            ? 'Not offered'
                            : airline.fee_type === 'percentage'
                              ? `${cls.fee_amount}% of package`
                              : formatNaira(cls.fee_amount)}
                        </AppText>
                      </View>
                    ))}
                  </View>
                </Card>
              ))}
        </View>
      )}

      <TrustRow />
    </Screen>
  );
}

const styles = StyleSheet.create({
  rowCard: { gap: spacing.md },
  rowHead: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: colors.emeraldFaint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  adminRow: { flexDirection: 'row', gap: spacing.xs },
  feeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: spacing.md,
  },
  classRows: {
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: spacing.md,
  },
  classRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
