import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import {
  Banknote,
  CalendarClock,
  ChevronRight,
  Compass,
  QrCode,
  Receipt,
  ShieldCheck,
  Tag,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import {
  InfoBanner,
  PaymentRow,
  StaffHeader,
  StatusBadge,
  TrustRow,
} from '@/src/components/patterns';
import {
  AppText,
  Badge,
  Button,
  Card,
  Chip,
  ErrorView,
  ProgressBar,
  Screen,
  SectionHeader,
  Skeleton,
  StatCard,
} from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { api } from '@/src/lib/api';
import { formatDate, formatNaira, percent, staffCode, titleCase } from '@/src/lib/format';
import { colors, radius, spacing, TAB_BAR_SPACE } from '@/src/theme';
import type { Booking } from '@/src/types';

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function DashboardScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [selectedPackageId, setSelectedPackageId] = useState<number | null>(null);

  const dashboard = useQuery({ queryKey: ['dashboard'], queryFn: api.dashboard });
  const packagesQuery = useQuery({ queryKey: ['package-types'], queryFn: api.packageTypes.list });
  const pending = useQuery({
    queryKey: ['bookings', 'awaiting-deposit'],
    queryFn: () => api.bookings.list({ status: 'awaiting_deposit' }),
  });
  const bookingsQuery = useQuery({
    queryKey: ['bookings', 'dashboard-feed', selectedPackageId],
    queryFn: () => api.bookings.list({ package_id: selectedPackageId ?? undefined, page: 1 }),
  });

  const data = dashboard.data;
  const stats = data?.stats;
  const packages = packagesQuery.data ?? [];
  const bookings = bookingsQuery.data?.data ?? [];
  const totalManifests = bookingsQuery.data?.meta?.total ?? bookings.length;
  const pendingCount = pending.data?.meta?.total ?? 0;

  const contractedSum = useMemo(
    () => (stats ? stats.total_collected + stats.outstanding_balances : 0),
    [stats],
  );
  const collectionPct = stats ? percent(stats.total_collected, contractedSum) : 0;

  const refresh = () => {
    void dashboard.refetch();
    void packagesQuery.refetch();
    void pending.refetch();
    void bookingsQuery.refetch();
  };

  return (
    <Screen
      bottomSpace={TAB_BAR_SPACE + spacing.xl}
      refreshControl={
        <RefreshControl
          refreshing={dashboard.isFetching && !dashboard.isLoading}
          onRefresh={refresh}
          tintColor={colors.emerald}
          colors={[colors.emerald]}
        />
      }>
      <StaffHeader user={user} onProfile={() => router.push('/profile')} />

      <Card style={styles.greetingCard}>
        <View style={styles.greetingTop}>
          <View style={styles.branchPill}>
            <Compass size={12} color={colors.emeraldDeep} />
            <AppText variant="eyebrow" color={colors.inkSoft}>
              {data?.settings?.company_name ?? 'Operations Desk'}
            </AppText>
          </View>
          <Badge
            label={user?.is_active !== false ? 'Shift Active' : 'Inactive'}
            tone="emerald"
            dot
            size="sm"
          />
        </View>
        <AppText variant="title" style={{ fontSize: 25, lineHeight: 30 }}>
          {greeting()}, {user?.name ?? 'Agent'}
        </AppText>
        <AppText variant="small" color={colors.muted}>
          {pendingCount > 0
            ? `${pendingCount} itinerary booking${pendingCount === 1 ? '' : 's'} awaiting 30% deposit validation today.`
            : `${formatDate(new Date(), 'long')} · All active itineraries meet deposit policy.`}
        </AppText>
        <View style={styles.deskStrip}>
          <ShieldCheck size={14} color={colors.emerald} />
          <AppText variant="caption" color={colors.inkSoft} style={{ flex: 1 }}>
            Ledger Mode: Audit-stamped ({staffCode(user?.id)}) · {data?.settings?.deposit_percent ?? 30}% tag gate
          </AppText>
        </View>
      </Card>

      {dashboard.isError ? (
        <ErrorView
          message={(dashboard.error as Error)?.message ?? 'Unable to load the dashboard.'}
          onRetry={() => void dashboard.refetch()}
        />
      ) : (
        <>
          <View style={styles.heroCard}>
            <View style={styles.heroGlow} />
            <View style={styles.heroTop}>
              <View style={{ flex: 1 }}>
                <AppText variant="eyebrow" color="rgba(255,255,255,0.58)">
                  Collected this month
                </AppText>
                {stats ? (
                  <AppText variant="amount" color={colors.white} style={styles.heroAmount}>
                    {formatNaira(stats.collected_this_month)}
                  </AppText>
                ) : (
                  <Skeleton width={170} height={32} style={{ marginTop: spacing.sm }} />
                )}
                <AppText variant="caption" color="rgba(255,255,255,0.6)">
                  {stats
                    ? `${stats.payments_this_month} payment${stats.payments_this_month === 1 ? '' : 's'} posted · ${collectionPct}% of contracted realized`
                    : 'Loading ledger…'}
                </AppText>
              </View>
              <View style={styles.heroSeal}>
                <Banknote size={20} color={colors.gold} strokeWidth={2.1} />
              </View>
            </View>
            <ProgressBar
              value={collectionPct}
              height={6}
              color={colors.gold}
              trackColor="rgba(255,255,255,0.12)"
            />
            <View style={styles.heroFooter}>
              <View>
                <AppText variant="caption" color="rgba(255,255,255,0.55)">
                  Outstanding receivables
                </AppText>
                <AppText variant="bodyStrong" color={colors.gold}>
                  {stats ? formatNaira(stats.outstanding_balances) : '—'}
                </AppText>
              </View>
              <Button
                label="Record tranche"
                size="sm"
                variant="gold"
                icon={Wallet}
                onPress={() => router.push('/clients')}
              />
            </View>
          </View>

          {pendingCount > 0 ? (
            <Pressable
              style={{ marginTop: spacing.md }}
              onPress={() => router.push('/clients?filter=pending')}>
              <InfoBanner
                tone="warning"
                title={`${pendingCount} booking${pendingCount === 1 ? '' : 's'} below the ${data?.settings?.deposit_percent ?? 30}% deposit floor`}
                message="No official tag can be issued until the deposit clears. Tap to review pending dossiers."
              />
            </Pressable>
          ) : null}

          <View style={styles.statsGrid}>
            <StatCard
              label="Active clients"
              value={stats ? String(stats.clients_count) : '—'}
              caption={stats ? `+${stats.clients_this_month} this month` : undefined}
              icon={Users}
              tone="emerald"
              style={styles.statCell}
            />
            <StatCard
              label="Deposits in"
              value={stats ? formatNaira(stats.deposits_collected, { compact: true }) : '—'}
              caption={`${collectionPct}% realized`}
              icon={Banknote}
              tone="gold"
              style={styles.statCell}
            />
            <StatCard
              label="Receivables due"
              value={stats ? formatNaira(stats.outstanding_balances, { compact: true }) : '—'}
              caption={`${pendingCount} awaiting deposit`}
              icon={CalendarClock}
              tone="coral"
              style={styles.statCell}
            />
            <StatCard
              label="Tags issued"
              value={stats ? String(stats.active_bookings) : '—'}
              caption="Validated manifests"
              icon={Tag}
              tone="navy"
              style={styles.statCell}
            />
          </View>

          <SectionHeader title="Operational actions" eyebrow="Fast dispatch" />
          <View style={styles.actionsRow}>
            <ActionTile
              icon={UserPlus}
              label="New booking"
              caption="KYC & instant tag"
              highlighted
              onPress={() => router.push('/booking/new')}
            />
            <ActionTile
              icon={QrCode}
              label="Tag lookup"
              caption="Search client or tag"
              onPress={() => router.push('/clients')}
            />
            <ActionTile
              icon={Wallet}
              label="Tranche entry"
              caption="Post instalment"
              onPress={() => router.push('/clients')}
            />
          </View>

          <SectionHeader
            title="Live booking & tag feed"
            eyebrow={`Total: ${totalManifests} manifests`}
            actionLabel="Directory"
            onAction={() => router.push('/clients')}
          />

          {packages.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.pkgFilterRow}>
              <Chip
                label="All itineraries"
                selected={selectedPackageId === null}
                onPress={() => setSelectedPackageId(null)}
              />
              {packages.map((pkg) => (
                <Chip
                  key={pkg.id}
                  label={pkg.name}
                  selected={selectedPackageId === pkg.id}
                  onPress={() =>
                    setSelectedPackageId((current) => (current === pkg.id ? null : pkg.id))
                  }
                />
              ))}
            </ScrollView>
          ) : null}

          {bookingsQuery.isLoading ? (
            <View style={{ gap: spacing.md }}>
              <Skeleton height={138} radius={radius.lg} />
              <Skeleton height={138} radius={radius.lg} />
            </View>
          ) : bookings.length === 0 ? (
            <Card>
              <AppText variant="small" color={colors.muted}>
                No bookings match this itinerary filter yet.
              </AppText>
            </Card>
          ) : (
            <View style={{ gap: spacing.md }}>
              {bookings.slice(0, 6).map((booking) => (
                <BookingFeedCard
                  key={booking.id}
                  booking={booking}
                  onOpenClient={() => router.push(`/client/${booking.client.id}`)}
                  onOpenBooking={() => router.push(`/booking/${booking.id}`)}
                  onCollectDeposit={() => router.push(`/booking/${booking.id}/payment`)}
                />
              ))}
            </View>
          )}

          <SectionHeader
            title="Recent collections"
            eyebrow="Cash desk"
            actionLabel="Reports"
            onAction={() => router.push('/reports')}
          />
          <Card padded={false} style={styles.collectionCard}>
            {data && data.recent_payments.length > 0 ? (
              data.recent_payments.map((payment) => (
                <PaymentRow
                  key={payment.id}
                  payment={payment}
                  showBooking
                  onPress={() =>
                    router.push(`/booking/${payment.booking_id}/receipt/${payment.id}`)
                  }
                />
              ))
            ) : (
              <View style={styles.emptyCollections}>
                <AppText variant="small" color={colors.muted}>
                  No payments posted yet.
                </AppText>
              </View>
            )}
          </Card>

          <TrustRow />
        </>
      )}
    </Screen>
  );
}

function ActionTile({
  icon: Icon,
  label,
  caption,
  highlighted,
  onPress,
}: {
  icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  label: string;
  caption: string;
  highlighted?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.actionTile,
        highlighted && styles.actionTileHighlighted,
        pressed && { opacity: 0.84 },
      ]}>
      <View
        style={[
          styles.actionIcon,
          highlighted && { backgroundColor: 'rgba(255,255,255,0.14)' },
        ]}>
        <Icon
          size={18}
          color={highlighted ? colors.gold : colors.emerald}
          strokeWidth={2.2}
        />
      </View>
      <AppText
        variant="bodyStrong"
        color={highlighted ? colors.white : colors.ink}
        style={{ fontSize: 12 }}
        numberOfLines={1}>
        {label}
      </AppText>
      <AppText
        variant="caption"
        color={highlighted ? 'rgba(255,255,255,0.72)' : colors.muted}
        style={{ fontSize: 10 }}
        numberOfLines={1}>
        {caption}
      </AppText>
      <ChevronRight
        size={13}
        color={highlighted ? 'rgba(255,255,255,0.6)' : colors.muted}
        style={styles.actionChevron}
      />
    </Pressable>
  );
}

function BookingFeedCard({
  booking,
  onOpenClient,
  onOpenBooking,
  onCollectDeposit,
}: {
  booking: Booking;
  onOpenClient: () => void;
  onOpenBooking: () => void;
  onCollectDeposit: () => void;
}) {
  const belowFloor = !booking.deposit_paid;
  const shortfall = Math.max(0, booking.minimum_deposit - booking.amount_paid);
  const progress = booking.progress_percent ?? percent(booking.amount_paid, booking.total_amount);

  return (
    <Card onPress={onOpenClient} style={{ gap: spacing.sm }}>
      <View style={styles.feedHeader}>
        <View style={styles.feedBadges}>
          {booking.tag_number ? (
            <>
              <Badge label={booking.tag_number} tone="navy" mono size="sm" />
              <Badge label="Tag Active" tone="emerald" dot size="sm" />
            </>
          ) : (
            <>
              <Badge label="PENDING DEPOSIT" tone="neutral" size="sm" />
              <Badge label="No Tag Issued" tone="coral" size="sm" />
            </>
          )}
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <AppText variant="eyebrow" style={{ fontSize: 8 }}>
            Ledger value
          </AppText>
          <AppText variant="bodyStrong" style={{ fontSize: 14 }}>
            {formatNaira(booking.total_amount)}
          </AppText>
        </View>
      </View>

      <View>
        <AppText variant="h3" style={{ fontSize: 16 }} numberOfLines={1}>
          {booking.client.name}
        </AppText>
        <AppText variant="caption" numberOfLines={1}>
          {booking.package.name} ({booking.travellers_count} Pax) · Visa {titleCase(booking.visa_status)} · Flight {titleCase(booking.flight_status)}
        </AppText>
      </View>

      <View style={styles.progressBox}>
        <View style={styles.progressTop}>
          <AppText variant="caption" color={colors.inkSoft}>
            Disbursed: {formatNaira(booking.amount_paid)}
          </AppText>
          <AppText
            variant="label"
            color={belowFloor ? colors.coral : colors.emeraldDeep}
            style={{ fontSize: 11 }}>
            {belowFloor
              ? `${progress}% (<${booking.deposit_percent}% Threshold)`
              : `${progress}% Collected`}
          </AppText>
        </View>
        <ProgressBar
          value={progress}
          height={6}
          color={belowFloor ? colors.coral : progress >= 100 ? colors.navy : colors.emerald}
        />
        <View style={styles.progressBottom}>
          <AppText variant="caption" color={belowFloor ? colors.coral : colors.muted} style={{ fontSize: 11 }}>
            {belowFloor
              ? `Requires ${formatNaira(shortfall, { compact: true })} to issue tag`
              : `Min. ${booking.deposit_percent}% Req. Met`}
          </AppText>
          <AppText variant="caption" style={{ fontSize: 11 }}>
            Bal: {formatNaira(booking.balance)}
          </AppText>
        </View>
      </View>

      <View style={styles.feedActionBar}>
        <AppText variant="caption" numberOfLines={1} style={{ flex: 1 }}>
          Desk: {booking.staff?.name ?? booking.client.staff?.name ?? 'Unassigned'}
        </AppText>
        <Button
          label="Ledger"
          size="sm"
          variant="secondary"
          icon={Receipt}
          onPress={onOpenClient}
          style={{ height: 34, paddingHorizontal: 10 }}
        />
        {belowFloor && booking.status === 'awaiting_deposit' ? (
          <Button
            label="Collect Deposit"
            size="sm"
            variant="gold"
            icon={Wallet}
            onPress={onCollectDeposit}
            style={{ height: 34, paddingHorizontal: 10 }}
          />
        ) : (
          <Button
            label="View Tag"
            size="sm"
            variant="dark"
            icon={QrCode}
            onPress={onOpenBooking}
            style={{ height: 34, paddingHorizontal: 10 }}
          />
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  greetingCard: { gap: spacing.xs, marginBottom: spacing.md },
  greetingTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  branchPill: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  deskStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.xs,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
  },
  heroCard: {
    backgroundColor: colors.navy,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
    overflow: 'hidden',
  },
  heroGlow: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(14,107,92,0.38)',
    top: -80,
    right: -50,
  },
  heroTop: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  heroAmount: { fontSize: 27, lineHeight: 32, marginTop: 2 },
  heroSeal: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  heroFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    marginTop: spacing.md,
  },
  statCell: { flexBasis: '47%', flexGrow: 1 },
  actionsRow: { flexDirection: 'row', gap: spacing.sm },
  actionTile: {
    flex: 1,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    padding: spacing.md,
    gap: 2,
  },
  actionTileHighlighted: {
    backgroundColor: colors.emeraldDeep,
    borderColor: colors.emeraldDeep,
  },
  actionIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.emeraldFaint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  actionChevron: { position: 'absolute', top: spacing.md, right: spacing.sm },
  pkgFilterRow: { gap: spacing.sm, paddingBottom: spacing.md },
  collectionCard: { paddingHorizontal: spacing.lg },
  emptyCollections: { padding: spacing.lg },
  feedHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  feedBadges: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, flex: 1 },
  progressBox: {
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.sm + 2,
    gap: 5,
  },
  progressTop: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  progressBottom: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  feedActionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingTop: spacing.xs,
  },
});
