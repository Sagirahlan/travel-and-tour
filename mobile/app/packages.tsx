import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { CalendarDays, Compass, Hotel, Pencil, Plane, Plus, Route, Trash2, Users } from 'lucide-react-native';
import React from 'react';
import { Alert, RefreshControl, StyleSheet, View } from 'react-native';

import { PackageIcon, TrustRow } from '@/src/components/patterns';
import {
  AppText,
  Badge,
  Button,
  Card,
  Divider,
  EmptyState,
  ErrorView,
  IconButton,
  PageHeader,
  ProgressBar,
  Screen,
  Skeleton,
} from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';
import { api } from '@/src/lib/api';
import { formatNaira, percent } from '@/src/lib/format';
import { colors, radius, spacing } from '@/src/theme';

export default function PackagesScreen() {
  const router = useRouter();
  const { hasRole } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const canBook = hasRole('manager', 'agent');
  const canManage = hasRole('manager');

  const remove = useMutation({
    mutationFn: (id: number) => api.packageTypes.remove(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['package-types'] });
      toast.showToast('Package deleted.', 'success');
    },
    onError: (error) => {
      toast.showToast(
        error instanceof Error ? error.message : 'Could not delete the package.',
        'error',
      );
    },
  });

  const confirmDelete = (pkg: { id: number; name: string }) => {
    Alert.alert(
      'Delete package',
      'Remove ' + pkg.name + ' from the catalog? Packages with bookings cannot be deleted.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => remove.mutate(pkg.id) },
      ],
    );
  };

  const query = useQuery({
    queryKey: ['package-types'],
    queryFn: api.packageTypes.list,
  });

  const packages = query.data ?? [];

  return (
    <Screen
      bottomSpace={spacing.xxxl}
      refreshControl={
        <RefreshControl
          refreshing={query.isRefetching}
          onRefresh={() => void query.refetch()}
          tintColor={colors.emerald}
          colors={[colors.emerald]}
        />
      }>
      <PageHeader
        title="Travel packages"
        eyebrow="Catalog & quotas"
        subtitle="Rates and slots."
        onBack={() => router.back()}
        right={
          canManage ? (
            <IconButton
              icon={Plus}
              variant="dark"
              accessibilityLabel="New package"
              onPress={() => router.push('/packages/edit')}
            />
          ) : canBook ? (
            <IconButton
              icon={Plus}
              variant="dark"
              accessibilityLabel="New booking"
              onPress={() => router.push('/booking/new')}
            />
          ) : null
        }
      />

      {query.isError ? (
        <ErrorView
          message={(query.error as Error)?.message ?? 'Could not load packages.'}
          onRetry={() => void query.refetch()}
        />
      ) : query.isLoading ? (
        <View style={{ gap: spacing.md }}>
          <Skeleton height={150} radius={radius.lg} />
          <Skeleton height={150} radius={radius.lg} />
          <Skeleton height={150} radius={radius.lg} />
        </View>
      ) : packages.length === 0 ? (
        <EmptyState
          icon={Compass}
          title="No active packages"
          message="Travel packages will appear here once enabled."
        />
      ) : (
        <View style={{ gap: spacing.md }}>
          {packages.map((pkg) => {
            const accent = pkg.accent_color || colors.emerald;
            const occupancy = percent(pkg.slots_taken, pkg.slot_limit);
            return (
              <Card key={pkg.id} style={{ gap: spacing.md }}>
                <View style={styles.head}>
                  <View style={[styles.iconBox, { backgroundColor: `${accent}18` }]}>
                    <PackageIcon code={pkg.code} size={23} color={accent} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={styles.titleRow}>
                      <AppText variant="h3">{pkg.name}</AppText>
                      <Badge label={pkg.code} tone="navy" mono size="sm" />
                    </View>
                    <AppText variant="caption">{pkg.tagline}</AppText>
                  </View>
                  {canManage ? (
                    <View style={styles.adminRow}>
                      <IconButton
                        icon={Pencil}
                        size={34}
                        variant="glass"
                        accessibilityLabel={`Edit ${pkg.name}`}
                        onPress={() => router.push(`/packages/edit?id=${pkg.id}`)}
                      />
                      <IconButton
                        icon={Trash2}
                        size={34}
                        variant="glass"
                        accessibilityLabel={`Delete ${pkg.name}`}
                        onPress={() => confirmDelete(pkg)}
                      />
                    </View>
                  ) : null}
                </View>

                <AppText variant="small" color={colors.inkSoft}>
                  {pkg.description}
                </AppText>

                {pkg.airline || pkg.hotel || pkg.trip_type ? (
                  <View style={styles.travelRow}>
                    {pkg.airline ? (
                      <View style={styles.metaPill}>
                        <Plane size={13} color={colors.muted} />
                        <AppText variant="caption">{pkg.airline.name}</AppText>
                      </View>
                    ) : null}
                    {pkg.hotel ? (
                      <View style={styles.metaPill}>
                        <Hotel size={13} color={colors.muted} />
                        <AppText variant="caption">{pkg.hotel.name}</AppText>
                      </View>
                    ) : null}
                    {pkg.trip_type ? (
                      <View style={styles.metaPill}>
                        <Route size={13} color={colors.muted} />
                        <AppText variant="caption">
                          {pkg.trip_type === 'round_trip' ? 'Round trip' : 'One way'}
                        </AppText>
                      </View>
                    ) : null}
                  </View>
                ) : null}

                <View style={styles.priceRow}>
                  <View>
                    <AppText variant="caption">Regular rate / person</AppText>
                    <AppText variant="h2" color={colors.emeraldDeep}>
                      {formatNaira(pkg.base_price)}
                    </AppText>
                  </View>
                  <View style={styles.metaColumn}>
                    <View style={styles.metaPill}>
                      <CalendarDays size={13} color={colors.muted} />
                      <AppText variant="caption">{pkg.duration_days} days</AppText>
                    </View>
                    <View style={styles.metaPill}>
                      <Users size={13} color={colors.muted} />
                      <AppText variant="caption">
                        {pkg.slots_remaining} of {pkg.slot_limit} left
                      </AppText>
                    </View>
                  </View>
                </View>

                <ProgressBar
                  value={occupancy}
                  height={6}
                  color={pkg.slots_remaining <= 5 ? colors.coral : accent}
                />

                <Divider />

                <View style={styles.seasonRow}>
                  <SeasonPill label="Low" multiplier={pkg.low_season_multiplier} base={pkg.base_price} />
                  <SeasonPill label="High" multiplier={pkg.high_season_multiplier} base={pkg.base_price} />
                  <SeasonPill label="Peak" multiplier={pkg.peak_season_multiplier} base={pkg.base_price} />
                </View>

                {canBook ? (
                  <Button
                    label={`Book ${pkg.name}`}
                    variant="secondary"
                    size="sm"
                    onPress={() => router.push('/booking/new')}
                  />
                ) : null}
              </Card>
            );
          })}
        </View>
      )}

      <TrustRow />
    </Screen>
  );
}

function SeasonPill({
  label,
  multiplier,
  base,
}: {
  label: string;
  multiplier: number;
  base: number;
}) {
  return (
    <View style={styles.seasonCell}>
      <AppText variant="caption" style={{ fontSize: 10 }}>
        {label} ({multiplier}×)
      </AppText>
      <AppText variant="label" style={{ fontSize: 12 }}>
        {formatNaira(Math.round(base * multiplier), { compact: true })}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  adminRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  metaColumn: { alignItems: 'flex-end', gap: 3 },
  metaPill: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  travelRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.md },
  seasonRow: { flexDirection: 'row', gap: spacing.sm },
  seasonCell: {
    flex: 1,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.sm,
    gap: 2,
  },
});
