import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  MessageCircle,
  Phone,
  Plus,
  QrCode,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react-native';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { PackageIcon, StaffHeader, StatusBadge } from '@/src/components/patterns';
import {
  AppText,
  Avatar,
  Badge,
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorView,
  FAB,
  IconButton,
  PageHeader,
  ProgressBar,
  Screen,
  SearchBar,
  Skeleton,
} from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';
import { api } from '@/src/lib/api';
import {
  formatNaira,
  percent,
  phoneHref,
  staffCode,
  whatsappUrl,
} from '@/src/lib/format';
import { colors, radius, spacing, TAB_BAR_SPACE } from '@/src/theme';
import type { Client } from '@/src/types';

type DirectoryFilter = 'all' | 'tagged' | 'pending' | 'cleared';

const filters: { key: DirectoryFilter; label: string }[] = [
  { key: 'all', label: 'All dossiers' },
  { key: 'tagged', label: 'Tag issued' },
  { key: 'pending', label: 'Pending deposit' },
  { key: 'cleared', label: 'Fully cleared' },
];

export default function ClientsScreen() {
  const { user, hasRole } = useAuth();
  const router = useRouter();
  const params = useLocalSearchParams<{ filter?: string }>();
  const canCreate = hasRole('manager', 'agent');

  const toast = useToast();
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const [packageId, setPackageId] = useState<number | null>(null);
  const [scanOpen, setScanOpen] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const scanBusy = useRef(false);

  const openScanner = async () => {
    if (!permission?.granted) {
      const result = await requestPermission();
      if (!result.granted) {
        toast.showToast('Camera permission is needed to scan tag QR codes.', 'info');
        return;
      }
    }
    setScanOpen(true);
  };

  const handleBarcode = async ({ data }: { data: string }) => {
    if (scanBusy.current) return;
    scanBusy.current = true;
    try {
      const payload = data.trim();
      const parts = payload.split('|');

      // Identity QR: STEADFAST|CLIENT|... or STEADFAST|BOOKING|...
      if (
        parts[0] === 'STEADFAST' &&
        (parts[1] === 'CLIENT' || parts[1] === 'BOOKING')
      ) {
        const resolved = await api.qr.resolve(payload);
        setScanOpen(false);
        router.push(
          resolved.type === 'client'
            ? `/client/${resolved.data.id}`
            : `/booking/${resolved.data.id}`,
        );
        return;
      }

      const tag = payload.startsWith('STEADFAST|')
        ? (parts[1] ?? '').trim()
        : payload;
      if (!tag) {
        toast.showToast('This QR code is not a Steadfast Tech tag or client code.', 'error');
        return;
      }
      const response = await api.bookings.list({ search: tag });
      const booking =
        response.data.find((item) => item.tag_number === tag) ?? response.data[0];
      if (!booking) {
        toast.showToast(`No booking found for tag ${tag}.`, 'error');
        setSearch(tag);
        return;
      }
      setScanOpen(false);
      setSearch(tag);
      router.push(`/booking/${booking.id}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not look up the tag.';
      toast.showToast(message, 'error');
    } finally {
      setTimeout(() => {
        scanBusy.current = false;
      }, 1200);
    }
  };
  const [filter, setFilter] = useState<DirectoryFilter>(
    params.filter === 'pending' ? 'pending' : 'all',
  );

  useEffect(() => {
    const timer = setTimeout(() => setTerm(search.trim()), 350);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (params.filter === 'pending') setFilter('pending');
  }, [params.filter]);

  const packagesQuery = useQuery({ queryKey: ['package-types'], queryFn: api.packageTypes.list });
  const packages = packagesQuery.data ?? [];

  const query = useInfiniteQuery({
    queryKey: ['clients', 'directory', term, packageId],
    queryFn: ({ pageParam }) =>
      api.clients.list({
        search: term || undefined,
        package_id: packageId ?? undefined,
        page: pageParam as number,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => {
      const meta = lastPage.meta;
      if (!meta) return undefined;
      return meta.current_page < meta.last_page ? meta.current_page + 1 : undefined;
    },
  });

  const clients = useMemo(
    () => query.data?.pages.flatMap((page) => page.data) ?? [],
    [query.data],
  );

  const visible = useMemo(() => {
    return clients.filter((client) => {
      const booking = client.latest_booking;
      if (filter === 'tagged') return Boolean(booking?.tag_number);
      if (filter === 'pending') return Boolean(booking) && !booking!.deposit_paid;
      if (filter === 'cleared') return Boolean(booking) && booking!.balance <= 0;
      return true;
    });
  }, [clients, filter]);

  const counts = useMemo(
    () => ({
      all: clients.length,
      tagged: clients.filter((client) => client.latest_booking?.tag_number).length,
      pending: clients.filter(
        (client) => client.latest_booking && !client.latest_booking.deposit_paid,
      ).length,
      cleared: clients.filter(
        (client) => client.latest_booking && client.latest_booking.balance <= 0,
      ).length,
    }),
    [clients],
  );

  const total = query.data?.pages[0]?.meta?.total ?? clients.length;

  return (
    <View style={{ flex: 1 }}>
      <Screen
        bottomSpace={TAB_BAR_SPACE + 74}
        refreshControl={
          <RefreshControl
            refreshing={query.isRefetching && !query.isFetchingNextPage}
            onRefresh={() => void query.refetch()}
            tintColor={colors.emerald}
            colors={[colors.emerald]}
          />
        }>
        <StaffHeader user={user} onProfile={() => router.push('/profile')} />

        <PageHeader
          title="Client directory"
          eyebrow={`${total} recorded dossier${total === 1 ? '' : 's'}`}
          subtitle="Name, tag, phone or NIN."
          right={
            canCreate ? (
              <IconButton
                icon={Plus}
                variant="dark"
                accessibilityLabel="Register a client"
                onPress={() => router.push('/booking/new')}
              />
            ) : null
          }
        />

        <View style={styles.searchRow}>
          <View style={{ flex: 1 }}>
            <SearchBar
              value={search}
              onChangeText={setSearch}
              placeholder="Search name, Tag, phone or ID…"
            />
          </View>
          <IconButton
            icon={QrCode}
            variant="dark"
            accessibilityLabel="Scan a tag QR code"
            onPress={() => void openScanner()}
          />
        </View>

        <View style={styles.chipRow}>
          {filters.map((item) => (
            <Chip
              key={item.key}
              label={`${item.label} · ${counts[item.key]}`}
              selected={filter === item.key}
              onPress={() => setFilter(item.key)}
            />
          ))}
        </View>

        {packages.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pkgRow}>
            <Chip
              label="All packages"
              selected={packageId === null}
              onPress={() => setPackageId(null)}
            />
            {packages.map((pkg) => (
              <Chip
                key={pkg.id}
                label={pkg.name}
                selected={packageId === pkg.id}
                onPress={() => setPackageId((current) => (current === pkg.id ? null : pkg.id))}
              />
            ))}
          </ScrollView>
        ) : null}

        <View style={styles.summaryRow}>
          <AppText variant="caption">
            Showing {visible.length} of {total} client{total === 1 ? '' : 's'}
          </AppText>
          {query.isFetching && !query.isLoading ? (
            <AppText variant="caption" color={colors.emerald}>
              Refreshing…
            </AppText>
          ) : null}
        </View>

        {query.isError ? (
          <ErrorView
            message={(query.error as Error)?.message ?? 'Could not load the directory.'}
            onRetry={() => void query.refetch()}
          />
        ) : query.isLoading ? (
          <View style={{ gap: spacing.md }}>
            <Skeleton height={140} radius={radius.lg} />
            <Skeleton height={140} radius={radius.lg} />
            <Skeleton height={140} radius={radius.lg} />
          </View>
        ) : visible.length === 0 ? (
          <EmptyState
            icon={filter === 'all' ? Users : QrCode}
            title={term ? 'No matching client' : 'Nothing in this bucket'}
            message={
              term
                ? `No client matches “${term}”. Try a tag number, ID or phone digits.`
                : 'Clients will appear here once they match this ledger filter.'
            }
            actionLabel={filter === 'all' && !term && canCreate ? 'Register a client' : undefined}
            onAction={() => router.push('/booking/new')}
          />
        ) : (
          <View style={{ gap: spacing.md }}>
            {visible.map((client) => (
              <DirectoryRow
                key={client.id}
                client={client}
                onOpen={() => router.push(`/client/${client.id}`)}
                onPay={() =>
                  client.latest_booking
                    ? router.push(`/booking/${client.latest_booking.id}/payment`)
                    : router.push(`/client/${client.id}`)
                }
              />
            ))}

            {query.hasNextPage && filter === 'all' ? (
              <Button
                label={query.isFetchingNextPage ? 'Loading…' : 'Load more clients'}
                variant="secondary"
                iconRight={ArrowUpRight}
                loading={query.isFetchingNextPage}
                onPress={() => void query.fetchNextPage()}
              />
            ) : null}
          </View>
        )}
      <Modal visible={scanOpen} animationType="slide" onRequestClose={() => setScanOpen(false)}>
        <View style={styles.scanScreen}>
          {permission?.granted ? (
            <CameraView
              style={StyleSheet.absoluteFill}
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={scanBusy.current ? undefined : (event) => void handleBarcode(event)}
            />
          ) : (
            <View style={styles.scanFallback}>
              <QrCode size={40} color={colors.white} />
              <AppText variant="body" color={colors.white} style={{ textAlign: 'center' }}>
                Camera access is required to scan tag QR codes.
              </AppText>
              <Button
                label="Grant camera access"
                onPress={() => void requestPermission()}
              />
            </View>
          )}
          <View style={styles.scanFooter}>
            <AppText variant="caption" color={colors.white} style={{ textAlign: 'center' }}>
              Point the camera at the manifest tag QR code
            </AppText>
            <Button label="Close scanner" variant="secondary" onPress={() => setScanOpen(false)} />
          </View>
        </View>
      </Modal>
    </Screen>

      {canCreate ? (
        <FAB
          label="Register New Client"
          icon={UserPlus}
          onPress={() => router.push('/booking/new')}
          bottomOffset={TAB_BAR_SPACE - 10}
        />
      ) : null}
    </View>
  );
}

function DirectoryRow({
  client,
  onOpen,
  onPay,
}: {
  client: Client;
  onOpen: () => void;
  onPay: () => void;
}) {
  const booking = client.latest_booking;
  const progress = booking
    ? booking.progress_percent ?? percent(booking.amount_paid, booking.total_amount)
    : 0;
  const belowFloor = Boolean(booking) && !booking!.deposit_paid;
  const shortfall = booking ? Math.max(0, booking.minimum_deposit - booking.amount_paid) : 0;
  const dispatcher = booking?.staff ?? client.staff;

  const reminder = `Hello ${client.name}, a balance of ${formatNaira(
    booking?.balance ?? client.outstanding,
  )} remains on your ${booking?.package.name ?? 'travel'} booking${
    booking?.tag_number ? ` (${booking.tag_number})` : ''
  }. Kindly settle at the desk.`;

  return (
    <Card padded={false} style={styles.row}>
      <Pressable onPress={onOpen} style={({ pressed }) => [styles.rowMain, pressed && { opacity: 0.88 }]}>
        <View style={styles.topStrip}>
          <View style={styles.badgesLeft}>
            {booking?.tag_number ? (
              <Badge label={booking.tag_number} tone="navy" mono size="sm" />
            ) : booking ? (
              <Badge label={`NO TAG (${progress}% DEPOSIT)`} tone="coral" size="sm" />
            ) : (
              <Badge label="NO BOOKING" tone="neutral" size="sm" />
            )}
            {booking ? (
              <Badge
                label={`${booking.package.code} · ${booking.travellers_count} PAX`}
                tone="neutral"
                icon={() => <PackageIcon code={booking.package.code} size={11} color={colors.emerald} />}
                size="sm"
              />
            ) : null}
          </View>

          <View style={{ alignItems: 'flex-end' }}>
            <AppText variant="eyebrow" style={{ fontSize: 8 }}>
              Remaining bal.
            </AppText>
            <AppText
              variant="bodyStrong"
              color={
                booking && booking.balance <= 0 ? colors.emeraldDeep : colors.ink
              }
              style={{ fontSize: 14 }}>
              {formatNaira(booking?.balance ?? client.outstanding)}
            </AppText>
          </View>
        </View>

        <View style={styles.identityRow}>
          <Avatar name={client.name} size={42} />
          <View style={{ flex: 1 }}>
            <AppText variant="bodyStrong" numberOfLines={1}>
              {client.name}
            </AppText>
            <AppText variant="caption" numberOfLines={1}>
              {client.phone} · {client.id_type} {client.id_number}
            </AppText>
          </View>
          {belowFloor ? (
            <Badge
              label={`Needs ${formatNaira(shortfall, { compact: true })}`}
              tone="coral"
              icon={AlertTriangle}
              size="sm"
            />
          ) : booking ? (
            <StatusBadge status={booking.status} size="sm" />
          ) : null}
        </View>

        {booking ? (
          <View style={styles.progressBlock}>
            <View style={styles.progressMeta}>
              <AppText variant="caption" color={colors.inkSoft}>
                Settled: {formatNaira(booking.amount_paid)}
              </AppText>
              <AppText variant="caption" color={colors.inkSoft}>
                Target: {formatNaira(booking.total_amount)}
              </AppText>
            </View>
            <ProgressBar
              value={progress}
              height={6}
              color={belowFloor ? colors.coral : booking.balance <= 0 ? colors.emeraldDeep : colors.emerald}
            />
            {belowFloor ? (
              <AppText variant="caption" color={colors.coral} style={{ fontSize: 11 }}>
                Tag unlocked automatically once {booking.deposit_percent}% deposit floor (
                {formatNaira(booking.minimum_deposit)}) is confirmed.
              </AppText>
            ) : null}
          </View>
        ) : null}
      </Pressable>

      <View style={styles.actionRow}>
        <AppText variant="caption" numberOfLines={1} style={styles.dispatchLabel}>
          Dispatch: {dispatcher ? `${dispatcher.name} (${staffCode(dispatcher.id)})` : 'Unassigned'}
        </AppText>
        <View style={styles.iconActions}>
          <Pressable
            accessibilityLabel="Call client"
            onPress={() => void Linking.openURL(phoneHref(client.phone))}
            style={styles.smallBtn}>
            <Phone size={15} color={colors.inkSoft} />
          </Pressable>
          <Pressable
            accessibilityLabel="WhatsApp client"
            onPress={() => void Linking.openURL(whatsappUrl(client.phone, reminder))}
            style={styles.smallBtn}>
            <MessageCircle size={15} color={colors.emerald} />
          </Pressable>
          {booking && booking.balance > 0 && !['cancelled', 'refunded'].includes(booking.status) ? (
            <Pressable
              accessibilityLabel={belowFloor ? 'Issue tag' : 'Record payment'}
              onPress={onPay}
              style={[
                styles.payPill,
                { backgroundColor: belowFloor ? colors.goldDeep : colors.emeraldDeep },
              ]}>
              <Wallet size={13} color={colors.white} />
              <AppText variant="label" color={colors.white} style={{ fontSize: 11 }}>
                {belowFloor ? 'Issue Tag' : 'Tranche'}
              </AppText>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityLabel="Open client dossier"
            onPress={onOpen}
            style={styles.smallBtn}>
            <ArrowRight size={15} color={colors.ink} />
          </Pressable>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  scanScreen: { flex: 1, backgroundColor: '#000' },
  scanFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    padding: spacing.xl,
  },
  scanFooter: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: spacing.xxl,
    gap: spacing.md,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.lg },
  pkgRow: { gap: spacing.sm, paddingTop: spacing.sm },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    marginBottom: spacing.md,
  },
  row: { overflow: 'hidden' },
  rowMain: { padding: spacing.lg, gap: spacing.md },
  topStrip: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  badgesLeft: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, flex: 1 },
  identityRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  progressBlock: { gap: 5 },
  progressMeta: { flexDirection: 'row', justifyContent: 'space-between' },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  dispatchLabel: { flex: 1, fontSize: 11 },
  iconActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  smallBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  payPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 9,
    paddingHorizontal: 10,
    height: 32,
  },
});
