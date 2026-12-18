import { useInfiniteQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { FileSearch, ShieldAlert } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';

import { InfoBanner, TrustRow } from '@/src/components/patterns';
import {
  AppText,
  Badge,
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorView,
  PageHeader,
  Screen,
  Skeleton,
} from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { api } from '@/src/lib/api';
import { formatDateTime, roleLabel } from '@/src/lib/format';
import { colors, radius, spacing } from '@/src/theme';

const actionFilters = [
  { key: '', label: 'All events' },
  { key: 'payment.recorded', label: 'Payments' },
  { key: 'booking.created', label: 'Bookings' },
  { key: 'client.created', label: 'Clients' },
  { key: 'travel.updated', label: 'Travel' },
  { key: 'staff.updated', label: 'Staff' },
];

export default function AuditScreen() {
  const router = useRouter();
  const { canViewAudit } = useAuth();
  const [action, setAction] = useState('');

  const query = useInfiniteQuery({
    queryKey: ['audit-logs', action],
    queryFn: ({ pageParam }) =>
      api.auditLogs({ action: action || undefined, page: pageParam as number }),
    initialPageParam: 1,
    enabled: canViewAudit,
    getNextPageParam: (lastPage) => {
      const meta = lastPage.meta;
      if (!meta) return undefined;
      return meta.current_page < meta.last_page ? meta.current_page + 1 : undefined;
    },
  });

  const logs = useMemo(
    () => query.data?.pages.flatMap((page) => page.data) ?? [],
    [query.data],
  );

  if (!canViewAudit) {
    return (
      <Screen>
        <PageHeader title="Audit trail" eyebrow="Compliance" onBack={() => router.back()} />
        <InfoBanner
          tone="warning"
          icon={ShieldAlert}
          title="Restricted access"
          message="Audit logs are accessible to managers and accountants only."
        />
      </Screen>
    );
  }

  return (
    <Screen
      bottomSpace={spacing.xxxl}
      refreshControl={
        <RefreshControl
          refreshing={query.isRefetching && !query.isFetchingNextPage}
          onRefresh={() => void query.refetch()}
          tintColor={colors.emerald}
          colors={[colors.emerald]}
        />
      }>
      <PageHeader
        title="Audit trail"
        eyebrow="Compliance ledger"
        subtitle="Operational and financial log."
        onBack={() => router.back()}
      />

      <View style={styles.chipRow}>
        {actionFilters.map((f) => (
          <Chip
            key={f.key || 'all'}
            label={f.label}
            selected={action === f.key}
            onPress={() => setAction(f.key)}
          />
        ))}
      </View>

      {query.isError ? (
        <ErrorView
          message={(query.error as Error)?.message ?? 'Unable to load audit trail.'}
          onRetry={() => void query.refetch()}
        />
      ) : query.isLoading ? (
        <View style={{ gap: spacing.md }}>
          <Skeleton height={88} radius={radius.lg} />
          <Skeleton height={88} radius={radius.lg} />
          <Skeleton height={88} radius={radius.lg} />
        </View>
      ) : logs.length === 0 ? (
        <EmptyState
          icon={FileSearch}
          title="No audit events"
          message="Matching operational events will appear here."
        />
      ) : (
        <View style={{ gap: spacing.sm }}>
          {logs.map((entry) => (
            <Card key={entry.id} style={{ gap: spacing.xs }}>
              <View style={styles.topRow}>
                <Badge label={entry.action} tone="navy" mono size="sm" />
                <AppText variant="caption">{formatDateTime(entry.created_at)}</AppText>
              </View>
              <AppText variant="bodyStrong" style={{ fontSize: 13 }}>
                {entry.description}
              </AppText>
              <AppText variant="caption">
                {entry.user
                  ? `${entry.user.name} (${roleLabel(entry.user.role ?? 'agent')})`
                  : 'System'}
                {entry.ip_address ? ` · ${entry.ip_address}` : ''}
              </AppText>
            </Card>
          ))}

          {query.hasNextPage ? (
            <Button
              label={query.isFetchingNextPage ? 'Loading…' : 'Load older events'}
              variant="secondary"
              loading={query.isFetchingNextPage}
              onPress={() => void query.fetchNextPage()}
              style={{ marginTop: spacing.sm }}
            />
          ) : null}
        </View>
      )}

      <TrustRow />
    </Screen>
  );
}

const styles = StyleSheet.create({
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
});
