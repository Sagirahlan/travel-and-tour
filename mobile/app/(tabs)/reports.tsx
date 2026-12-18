import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import {
  Banknote,
  CalendarClock,
  Layers,
  RotateCcw,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';

import { PackageIcon, StaffHeader, TrustRow } from '@/src/components/patterns';
import {
  AppText,
  Avatar,
  Badge,
  Card,
  Chip,
  EmptyState,
  ErrorView,
  PageHeader,
  ProgressBar,
  Screen,
  SectionHeader,
  Skeleton,
  StatCard,
} from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { api } from '@/src/lib/api';
import {
  addDaysISO,
  formatNaira,
  percent,
  roleLabel,
  startOfMonthISO,
  todayISO,
} from '@/src/lib/format';
import { colors, radius, spacing, TAB_BAR_SPACE } from '@/src/theme';

type RangeKey = 'ytd' | 'month' | '30d' | '90d';

const rangeOptions: { key: RangeKey; label: string }[] = [
  { key: 'ytd', label: 'Year to date' },
  { key: 'month', label: 'This month' },
  { key: '30d', label: 'Last 30 days' },
  { key: '90d', label: 'Last 90 days' },
];

function computeDates(key: RangeKey): { from: string; to: string } {
  const today = todayISO();
  if (key === 'month') return { from: startOfMonthISO(), to: today };
  if (key === '30d') return { from: addDaysISO(-30), to: today };
  if (key === '90d') return { from: addDaysISO(-90), to: today };
  const year = new Date().getFullYear();
  return { from: `${year}-01-01`, to: `${year}-12-31` };
}

export default function ReportsScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [rangeKey, setRangeKey] = useState<RangeKey>('ytd');

  const dates = useMemo(() => computeDates(rangeKey), [rangeKey]);

  const query = useQuery({
    queryKey: ['reports', dates.from, dates.to],
    queryFn: () => api.reports(dates),
  });

  const report = query.data;
  const summary = report?.summary;
  const maxMonthly = useMemo(() => {
    const values = (report?.monthly ?? []).map((m) => m.collected);
    return Math.max(1, ...values);
  }, [report?.monthly]);

  return (
    <Screen
      bottomSpace={TAB_BAR_SPACE + spacing.xl}
      refreshControl={
        <RefreshControl
          refreshing={query.isRefetching}
          onRefresh={() => void query.refetch()}
          tintColor={colors.emerald}
          colors={[colors.emerald]}
        />
      }>
      <StaffHeader user={user} onProfile={() => router.push('/profile')} />

      <PageHeader
        title="Ledger reports"
        eyebrow="Agency analytics"
        subtitle="Collections and performance."
      />

      <View style={styles.chipRow}>
        {rangeOptions.map((opt) => (
          <Chip
            key={opt.key}
            label={opt.label}
            selected={rangeKey === opt.key}
            onPress={() => setRangeKey(opt.key)}
          />
        ))}
      </View>

      {query.isError ? (
        <ErrorView
          message={(query.error as Error)?.message ?? 'Unable to load reports.'}
          onRetry={() => void query.refetch()}
        />
      ) : query.isLoading || !report || !summary ? (
        <View style={{ gap: spacing.md, marginTop: spacing.lg }}>
          <Skeleton height={150} radius={radius.lg} />
          <Skeleton height={120} radius={radius.lg} />
          <Skeleton height={160} radius={radius.lg} />
        </View>
      ) : (
        <>
          <View style={styles.heroCard}>
            <View style={styles.heroTop}>
              <View style={{ flex: 1 }}>
                <AppText variant="eyebrow" color="rgba(255,255,255,0.6)">
                  Total collected ({dates.from} → {dates.to})
                </AppText>
                <AppText variant="amount" color={colors.white} style={{ marginTop: 4 }}>
                  {formatNaira(summary.collected)}
                </AppText>
                <AppText variant="caption" color="rgba(255,255,255,0.64)">
                  {percent(summary.collected, summary.contracted)}% of{' '}
                  {formatNaira(summary.contracted, { compact: true })} contracted across{' '}
                  {summary.bookings} bookings
                </AppText>
              </View>
              <View style={styles.heroSeal}>
                <TrendingUp size={20} color={colors.gold} />
              </View>
            </View>
            <ProgressBar
              value={percent(summary.collected, summary.contracted)}
              height={7}
              color={colors.gold}
              trackColor="rgba(255,255,255,0.12)"
            />
          </View>

          <View style={styles.statsGrid}>
            <StatCard
              label="Initial deposits"
              value={formatNaira(summary.deposits, { compact: true })}
              icon={Banknote}
              tone="emerald"
              style={styles.statCell}
            />
            <StatCard
              label="Instalments"
              value={formatNaira(summary.instalments, { compact: true })}
              icon={Wallet}
              tone="gold"
              style={styles.statCell}
            />
            <StatCard
              label="Outstanding"
              value={formatNaira(summary.outstanding, { compact: true })}
              icon={CalendarClock}
              tone="coral"
              style={styles.statCell}
            />
            <StatCard
              label="Travellers"
              value={String(summary.travellers)}
              caption={`${summary.clients} new clients`}
              icon={Users}
              tone="navy"
              style={styles.statCell}
            />
          </View>

          {summary.refunds > 0 ? (
            <Card style={styles.refundBanner}>
              <RotateCcw size={16} color={colors.coral} />
              <AppText variant="small" color={colors.coral} style={{ flex: 1 }}>
                Refunds issued in range: {formatNaira(summary.refunds)}
              </AppText>
            </Card>
          ) : null}

          <SectionHeader title="Monthly collections" eyebrow="Cash flow" />
          <Card style={{ gap: spacing.md }}>
            {report.monthly.length === 0 ? (
              <AppText variant="small" color={colors.muted}>
                No collection entries in this window.
              </AppText>
            ) : (
              <View style={styles.chartRow}>
                {report.monthly.map((m) => {
                  const pct = Math.max(8, Math.round((m.collected / maxMonthly) * 100));
                  return (
                    <View key={m.month} style={styles.barCol}>
                      <AppText variant="caption" style={{ fontSize: 10 }} numberOfLines={1}>
                        {formatNaira(m.collected, { compact: true })}
                      </AppText>
                      <View style={styles.barTrack}>
                        <View style={[styles.barFill, { height: `${pct}%` }]} />
                      </View>
                      <AppText variant="label" style={{ fontSize: 11 }}>
                        {m.label}
                      </AppText>
                    </View>
                  );
                })}
              </View>
            )}
          </Card>

          <SectionHeader title="By travel package" eyebrow={`${report.by_package.length} active`} />
          {report.by_package.length === 0 ? (
            <EmptyState
              compact
              icon={Layers}
              title="No package activity"
              message="Bookings created within the selected period will appear here."
            />
          ) : (
            <View style={{ gap: spacing.md }}>
              {report.by_package.map((row) => {
                const pct = percent(row.collected, row.contracted);
                return (
                  <Card key={row.package.id} style={{ gap: spacing.sm }}>
                    <View style={styles.pkgHead}>
                      <View
                        style={[
                          styles.pkgIcon,
                          { backgroundColor: `${row.package.accent_color || colors.emerald}18` },
                        ]}>
                        <PackageIcon
                          code={row.package.code}
                          size={19}
                          color={row.package.accent_color || colors.emerald}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <AppText variant="bodyStrong">{row.package.name}</AppText>
                        <AppText variant="caption">
                          {row.bookings} booking{row.bookings === 1 ? '' : 's'} · {row.travellers}{' '}
                          traveller{row.travellers === 1 ? '' : 's'}
                        </AppText>
                      </View>
                      <Badge label={`${pct}%`} tone="emerald" size="sm" />
                    </View>
                    <ProgressBar
                      value={pct}
                      height={6}
                      color={row.package.accent_color || colors.emerald}
                    />
                    <View style={styles.pkgNumbers}>
                      <AppText variant="caption">
                        Collected {formatNaira(row.collected, { compact: true })}
                      </AppText>
                      <AppText variant="caption">
                        Due {formatNaira(row.outstanding, { compact: true })}
                      </AppText>
                    </View>
                  </Card>
                );
              })}
            </View>
          )}

          <SectionHeader title="Desk agent collections" eyebrow="Team leaderboard" />
          <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
            {report.by_staff.map((row, idx) => (
              <View
                key={row.staff.id}
                style={[
                  styles.staffRow,
                  idx < report.by_staff.length - 1 && styles.staffRowBorder,
                ]}>
                <Avatar name={row.staff.name} size={40} />
                <View style={{ flex: 1 }}>
                  <AppText variant="bodyStrong" style={{ fontSize: 14 }}>
                    {row.staff.name}
                  </AppText>
                  <AppText variant="caption">
                    {roleLabel(row.staff.role ?? 'agent')} · {row.bookings} bookings · {row.payments}{' '}
                    payments
                  </AppText>
                </View>
                <AppText variant="bodyStrong" color={colors.emeraldDeep} style={{ fontSize: 14 }}>
                  {formatNaira(row.collected, { compact: true })}
                </AppText>
              </View>
            ))}
          </Card>

          <TrustRow />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  heroCard: {
    marginTop: spacing.lg,
    backgroundColor: colors.navy,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  heroTop: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  heroSeal: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    marginTop: spacing.md,
  },
  statCell: { flexBasis: '47%', flexGrow: 1 },
  refundBanner: {
    marginTop: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.coralSoft,
    borderColor: 'rgba(201,84,74,0.2)',
  },
  chartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.sm,
    height: 150,
    paddingTop: spacing.sm,
  },
  barCol: { flex: 1, alignItems: 'center', gap: 6, height: '100%', justifyContent: 'flex-end' },
  barTrack: {
    width: '68%',
    maxWidth: 30,
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: colors.canvasDeep,
    borderRadius: radius.xs,
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    backgroundColor: colors.emerald,
    borderRadius: radius.xs,
  },
  pkgHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  pkgIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pkgNumbers: { flexDirection: 'row', justifyContent: 'space-between' },
  staffRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  staffRowBorder: { borderBottomWidth: 1, borderBottomColor: colors.line },
});
