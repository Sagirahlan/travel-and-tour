import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import {
  ArrowRight,
  BadgeCheck,
  CreditCard,
  Lock,
  Receipt,
  ShieldCheck,
  Users,
} from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { InfoBanner, StatusBadge, TagCard, TrustRow } from '@/src/components/patterns';
import {
  AppText,
  Avatar,
  Badge,
  Button,
  Card,
  Divider,
  ErrorView,
  Input,
  KeyValue,
  PageHeader,
  ProgressBar,
  Screen,
  SectionHeader,
  Sheet,
  Skeleton,
} from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';
import { ApiError, api } from '@/src/lib/api';
import {
  formatDateTime,
  formatNaira,
  roleLabel,
  staffCode,
  tagQrPayload,
  todayISO,
} from '@/src/lib/format';
import { colors, radius, spacing } from '@/src/theme';
import type { Booking, Payment } from '@/src/types';

export default function BookingPaymentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const bookingId = Number(id);
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const bookingQuery = useQuery({
    queryKey: ['booking', bookingId],
    queryFn: () => api.bookings.get(bookingId),
    enabled: Number.isFinite(bookingId),
  });

  const booking = bookingQuery.data;
  const isDeposit = useMemo(
    () => !booking?.payments?.some((payment) => payment.type !== 'refund'),
    [booking],
  );

  const [amount, setAmount] = useState('');
  const [pendingRef, setPendingRef] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{
    tagIssued: boolean;
    tagNumber: string | null;
    qrPayload: string | null;
    receiptNumber: string | null;
    receiptId: number;
    amount: number;
    balance: number;
  } | null>(null);

  useEffect(() => {
    if (!booking) return;
    setAmount(
      isDeposit
        ? String(Math.round(booking.minimum_deposit))
        : String(Math.round(booking.balance)),
    );
  }, [booking?.id, isDeposit]);

  const numericAmount = Number(amount.replace(/[^\d.]/g, '')) || 0;
  const floor = booking?.minimum_deposit ?? 0;
  const floorPercent = booking?.deposit_percent ?? 30;
  const compliance = isDeposit && floor > 0 ? Math.min(100, Math.round((numericAmount / floor) * 100)) : 100;
  const totalShare = booking?.total_amount ? Math.min(100, (numericAmount / booking.total_amount) * 100) : 0;
  const meetsFloor = !isDeposit || numericAmount + 0.01 >= floor;
  const exceedsBalance = Boolean(booking) && numericAmount > (booking?.balance ?? 0) + 0.01;
  const projectedBalance = Math.max(0, (booking?.balance ?? 0) - numericAmount);
  const yearTwoDigits = String(new Date().getFullYear()).slice(-2);
  const previewSequence =
    booking?.tag_number ?? `${booking?.package.code ?? 'PKG'}-${yearTwoDigits}-NEXT`;

  const refreshLedger = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['booking', bookingId] }),
      queryClient.invalidateQueries({ queryKey: ['bookings'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      queryClient.invalidateQueries({ queryKey: ['client'] }),
      queryClient.invalidateQueries({ queryKey: ['clients'] }),
    ]);
  };

  const confirmPayment = async (payment: Payment) => {
    setPendingRef(null);
    let fresh: Booking | null = null;
    try {
      fresh = await api.bookings.get(bookingId);
    } catch {
      fresh = booking ?? null;
    }
    setSuccess({
      tagIssued: !booking?.tag_number && Boolean(fresh?.tag_number),
      tagNumber: fresh?.tag_number ?? null,
      qrPayload: fresh?.tag_number ? tagQrPayload(fresh) : null,
      receiptNumber: payment.receipt_number,
      receiptId: payment.id,
      amount: payment.amount,
      balance: fresh?.balance ?? booking?.balance ?? 0,
    });
    await refreshLedger();
    toast.showToast('NABRoll payment confirmed and posted to the ledger.', 'success');
  };

  const verifyRef = useMutation({
    mutationFn: (transactionRef: string) => api.nabroll.verify(transactionRef),
    onSuccess: async (result) => {
      if (result.payment) {
        await confirmPayment(result.payment);
      } else {
        toast.showToast(
          'Payment not confirmed yet. Tap verify again once the client has paid.',
          'info',
        );
      }
    },
    onError: (err) => {
      const apiError = err as ApiError;
      setError(apiError.firstError() ?? apiError.message ?? 'Could not verify the payment.');
    },
  });

  const chargeNabroll = useMutation({
    mutationFn: async () => {
      const tx = await api.nabroll.initiate(bookingId, { amount: numericAmount });
      if (!tx.payment_url) {
        throw new ApiError('NABRoll did not return a checkout URL.');
      }
      if (tx.transaction_ref) setPendingRef(tx.transaction_ref);
      await WebBrowser.openBrowserAsync(tx.payment_url);
      return tx.transaction_ref ?? null;
    },
    onSuccess: (ref) => {
      if (ref) verifyRef.mutate(ref);
    },
    onError: (err) => {
      const apiError = err as ApiError;
      setError(apiError.firstError() ?? apiError.message ?? 'Could not start the NABRoll payment.');
    },
  });

  const submit = () => {
    setError(null);
    if (numericAmount < 1) {
      setError('Enter the amount tendered at the desk.');
      return;
    }
    if (!meetsFloor) {
      setError(`The minimum initial deposit is ${formatNaira(floor)} (${floorPercent}%).`);
      return;
    }
    if (exceedsBalance) {
      setError(`This exceeds the outstanding balance of ${formatNaira(booking?.balance ?? 0)}.`);
      return;
    }
    if (pendingRef) {
      verifyRef.mutate(pendingRef);
      return;
    }
    chargeNabroll.mutate();
  };

  if (bookingQuery.isLoading) {
    return (
      <Screen>
        <PageHeader title="Payment desk" eyebrow="Deposit & tag" onBack={() => router.back()} />
        <Skeleton height={160} radius={radius.lg} />
        <View style={{ height: spacing.md }} />
        <Skeleton height={220} radius={radius.lg} />
      </Screen>
    );
  }

  if (bookingQuery.isError || !booking) {
    return (
      <Screen>
        <PageHeader title="Payment desk" eyebrow="Deposit & tag" onBack={() => router.back()} />
        <ErrorView
          message={(bookingQuery.error as Error)?.message ?? 'Booking not found.'}
          onRetry={() => void bookingQuery.refetch()}
        />
      </Screen>
    );
  }

  const quickAmounts = isDeposit
    ? [
        { label: `30% floor · ${formatNaira(floor, { compact: true })}`, value: floor },
        { label: 'Half of balance', value: Math.round(booking.balance / 2) },
        { label: 'Full balance', value: Math.round(booking.balance) },
      ]
    : [
        { label: 'Half of balance', value: Math.round(booking.balance / 2) },
        { label: 'Full balance', value: Math.round(booking.balance) },
      ];

  return (
    <Screen keyboard bottomSpace={spacing.xxxl}>
      <PageHeader
        title={isDeposit ? 'Initial deposit & tag' : 'Record instalment'}
        eyebrow={isDeposit ? 'Gate 3 of 4 · Validation & tag allocator' : 'Ledger tranche entry'}
        subtitle={
          isDeposit
            ? 'Clear the minimum deposit floor to unlock the official manifest tag.'
            : 'Post a verified tranche to the client ledger.'
        }
        onBack={() => router.back()}
      />

      <View style={styles.gateBannerStrip}>
        <Badge
          label={isDeposit ? 'GATE 3 OF 4' : 'TRANCHE POST'}
          tone="emerald"
          size="sm"
        />
        <AppText variant="caption" style={{ flex: 1 }}>
          Validation & Tag Allocator
        </AppText>
        <View style={styles.securedBadge}>
          <Lock size={11} color={colors.emeraldDeep} />
          <AppText variant="eyebrow" color={colors.emeraldDeep} style={{ fontSize: 9 }}>
            AUDIT SECURED
          </AppText>
        </View>
      </View>

      {isDeposit ? (
        <View style={{ marginBottom: spacing.md }}>
          <InfoBanner
            tone="info"
            title={`Deposit Threshold Policy · ${floorPercent}% MANDATORY`}
            message={`Minimum ${floorPercent}% (${formatNaira(floor)}) required to issue the tag.`}
          />
        </View>
      ) : null}

      <Card style={{ gap: spacing.md }}>
        <View style={styles.clientRow}>
          <Avatar name={booking.client.name} size={44} />
          <View style={{ flex: 1 }}>
            <AppText variant="bodyStrong">{booking.client.name}</AppText>
            <AppText variant="caption">
              {booking.package.name} · {booking.travellers_count} traveller
              {booking.travellers_count === 1 ? '' : 's'} · {booking.reference}
            </AppText>
          </View>
          <StatusBadge status={booking.status} size="sm" />
        </View>
        <Divider />
        <View style={styles.moneyRow}>
          <View>
            <AppText variant="caption">Contracted total</AppText>
            <AppText variant="bodyStrong">{formatNaira(booking.total_amount)}</AppText>
          </View>
          <View>
            <AppText variant="caption">Settled</AppText>
            <AppText variant="bodyStrong" color={colors.emeraldDeep}>
              {formatNaira(booking.amount_paid)}
            </AppText>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <AppText variant="caption">Balance</AppText>
            <AppText variant="bodyStrong" color={colors.coral}>
              {formatNaira(booking.balance)}
            </AppText>
          </View>
        </View>
        {booking.tag_number ? (
          <TagCard
            tagNumber={booking.tag_number}
            qrPayload={tagQrPayload(booking)}
            issuedAt={booking.tag_issued_at}
            balance={booking.balance}
          />
        ) : null}
      </Card>

      <SectionHeader
        title={isDeposit ? 'Deposit threshold' : 'Tranche amount'}
        eyebrow={isDeposit ? `${floorPercent}% minimum deposit` : 'Ledger'}
      />

      <Card style={{ gap: spacing.lg }}>
        <Input
          label="Amount tendered"
          required
          value={amount}
          onChangeText={(value) => {
            setAmount(value.replace(/[^\d.]/g, ''));
            setError(null);
          }}
          keyboardType="numeric"
          prefix="₦"
          inputStyle={styles.amountInput}
          error={error}
        />

        <View style={styles.quickRow}>
          {quickAmounts.map((quick) => (
            <Pressable
              key={quick.label}
              onPress={() => {
                setAmount(String(quick.value));
                setError(null);
              }}
              style={({ pressed }) => [styles.quickChip, pressed && { opacity: 0.78 }]}>
              <AppText variant="label" color={colors.emeraldDeep} style={{ fontSize: 11 }}>
                {quick.label}
              </AppText>
            </Pressable>
          ))}
        </View>

        {isDeposit ? (
          <View style={styles.gateBlock}>
            <View style={styles.gateLabels}>
              <AppText variant="caption" color={colors.muted}>
                Payment progress vs floor
              </AppText>
              <AppText variant="caption" color={colors.inkSoft}>
                {formatNaira(numericAmount)} of {formatNaira(booking.total_amount, { compact: true })}
              </AppText>
            </View>
            <ProgressBar
              value={totalShare > 0 ? totalShare : compliance}
              height={9}
              color={meetsFloor ? colors.emerald : colors.gold}
              trackColor={colors.canvasDeep}
            />
            <View style={styles.floorScale}>
              <AppText variant="caption" style={{ fontSize: 10 }}>
                ₦0
              </AppText>
              <AppText variant="caption" color={colors.coral} style={{ fontSize: 10 }}>
                {floorPercent}% Floor ({formatNaira(floor)})
              </AppText>
              <AppText variant="caption" style={{ fontSize: 10 }}>
                {formatNaira(booking.total_amount, { compact: true })}
              </AppText>
            </View>
            <View style={styles.gateStatus}>
              {meetsFloor ? (
                <Badge
                  label={`Criteria Passed: +${formatNaira(Math.max(0, numericAmount - floor))} above floor`}
                  tone="emerald"
                  icon={BadgeCheck}
                  size="sm"
                />
              ) : (
                <Badge
                  label={`Short by ${formatNaira(Math.max(0, floor - numericAmount))}`}
                  tone="gold"
                  size="sm"
                />
              )}
              <AppText variant="label" color={meetsFloor ? colors.emeraldDeep : colors.goldDeep} style={{ fontSize: 11 }}>
                {totalShare.toFixed(1)}%
              </AppText>
            </View>
          </View>
        ) : null}

        <View style={{ gap: 8 }}>
          <AppText variant="label">Payment channel</AppText>
          <View style={styles.nabrollCard}>
            <View style={styles.nabrollIcon}>
              <CreditCard size={16} color={colors.navy} strokeWidth={2.2} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <AppText variant="label" style={{ fontSize: 12 }}>
                NABRoll secure checkout
              </AppText>
              <AppText variant="caption" style={{ fontSize: 11 }}>
                Pay on the NABRoll page, then verify.
                
              </AppText>
            </View>
          </View>
          {pendingRef ? (
            <View style={styles.pendingRow}>
              <AppText variant="caption" style={{ flex: 1, fontSize: 11 }}>
                Awaiting {pendingRef}. Tap verify after
                payment.
              </AppText>
            </View>
          ) : null}
        </View>
      </Card>

      <Card style={{ gap: spacing.sm }}>
        <View style={styles.stampRow}>
          <View style={styles.stampSeal}>
            <ShieldCheck size={16} color={colors.emerald} strokeWidth={2.2} />
          </View>
          <View style={{ flex: 1 }}>
            <AppText variant="caption" color={colors.muted}>
              Attending desk agent
            </AppText>
            <AppText variant="bodyStrong" style={{ fontSize: 14 }}>
              {user?.name ?? 'Current staff'}
            </AppText>
            <AppText variant="caption" style={{ fontSize: 11 }}>
              {roleLabel(user?.role ?? 'agent')} · {staffCode(user?.id)} ·{' '}
              {formatDateTime(new Date())}
            </AppText>
          </View>
          <Lock size={15} color={colors.muted} strokeWidth={2} />
        </View>
        <AppText variant="caption" style={{ fontSize: 11 }}>
          Posting locks this entry with your staff stamp.
          
        </AppText>
      </Card>

      <Card style={styles.sequencePreviewCard}>
        <View style={styles.seqTop}>
          <AppText variant="eyebrow" color={colors.inkSoft}>
            Sequence allocation preview
          </AppText>
          <Badge
            label={
              meetsFloor
                ? `${booking.package.code} slate ready`
                : 'Tag locked below floor'
            }
            tone={meetsFloor ? 'gold' : 'neutral'}
            size="sm"
          />
        </View>
        <View style={styles.seqBox}>
          <View style={{ flex: 1, gap: 2 }}>
            <AppText variant="eyebrow" style={{ fontSize: 9 }}>
              Official manifest sequence
            </AppText>
            <AppText variant="h2" color={meetsFloor ? colors.navy : colors.muted}>
              {previewSequence}
            </AppText>
            <AppText variant="caption">
              Format: Package {booking.package.code} · Year 20{yearTwoDigits} · Sequence
            </AppText>
          </View>
          {meetsFloor ? (
            <View style={styles.previewQr}>
              <QRCode
                value={tagQrPayload({
                  tag_number: previewSequence,
                  client: booking.client,
                  package: booking.package,
                  departure_date: booking.departure_date,
                  travellers_count: booking.travellers_count,
                })}
                size={54}
                color={colors.navy}
                backgroundColor={colors.white}
              />
            </View>
          ) : null}
        </View>
        <View style={styles.seqBalanceRow}>
          <AppText variant="caption">Unsettled itinerary balance after entry</AppText>
          <AppText variant="bodyStrong" color={colors.ink}>
            {formatNaira(projectedBalance)}
          </AppText>
        </View>
      </Card>

      <Button
        label={
          pendingRef
            ? 'Verify NABRoll payment'
            : isDeposit
              ? `Charge deposit via NABRoll${meetsFloor ? '' : ' · floor not met'}`
              : `Charge ${formatNaira(numericAmount, { compact: true })} via NABRoll`
        }
        size="lg"
        icon={pendingRef ? BadgeCheck : CreditCard}
        loading={chargeNabroll.isPending || verifyRef.isPending}
        disabled={!meetsFloor || exceedsBalance}
        onPress={submit}
      />

      <Button
        label="Open client ledger"
        variant="ghost"
        iconRight={ArrowRight}
        onPress={() => router.push(`/client/${booking.client.id}`)}
      />

      <TrustRow />

      <Sheet
        visible={Boolean(success)}
        onClose={() => {
          const clientId = booking.client.id;
          setSuccess(null);
          router.replace(`/client/${clientId}`);
        }}
        title={success?.tagIssued ? 'Tag generated' : 'Payment posted'}
        subtitle={
          success?.tagIssued
            ? 'The official manifest sequence is now live.'
            : 'The tranche is stamped in the client ledger.'
        }
        footer={
          <View style={{ gap: spacing.sm }}>
            <Button
              label="View receipt"
              icon={Receipt}
              onPress={() => {
                if (!success) return;
                const target = success;
                setSuccess(null);
                router.replace(
                  `/booking/${booking.id}/receipt/${target.receiptId}`,
                );
              }}
            />
            <Button
              label="Open client ledger"
              variant="secondary"
              onPress={() => {
                const clientId = booking.client.id;
                setSuccess(null);
                router.replace(`/client/${clientId}`);
              }}
            />
          </View>
        }>
        {success ? (
          <View style={{ gap: spacing.lg }}>
            <View style={styles.successHead}>
              <View style={styles.successSeal}>
                <BadgeCheck size={24} color={colors.emeraldDeep} strokeWidth={2.2} />
              </View>
              <View style={{ flex: 1 }}>
                <AppText variant="h2">{formatNaira(success.amount)}</AppText>
                <AppText variant="caption">
                  NABRoll checkout · {success.receiptNumber ?? 'Receipt pending'}
                </AppText>
              </View>
            </View>

            {success.tagNumber ? (
              <TagCard
                tagNumber={success.tagNumber}
                qrPayload={success.qrPayload}
                balance={success.balance}
                issuedAt={new Date().toISOString()}
              />
            ) : null}

            <Card style={{ gap: 0 }}>
              <KeyValue label="Remaining balance" value={formatNaira(success.balance)} />
              <KeyValue
                label="Deposit floor"
                value={formatNaira(floor)}
                icon={Users}
                last
              />
            </Card>

            <View style={styles.successNote}>
              <AppText variant="caption">
                {success.tagIssued
                  ? 'Sequence allocated in the manifest. QR key is embedded in the tag card above.'
                  : 'Balance reminder can be shared from the client ledger.'}
              </AppText>
            </View>
          </View>
        ) : null}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  clientRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  moneyRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  amountInput: { fontSize: 22, fontFamily: 'DMSans_700Bold' },
  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  quickChip: {
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.emeraldSoft,
    backgroundColor: colors.emeraldFaint,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
  },
  gateBlock: { gap: spacing.sm },
  gateLabels: { flexDirection: 'row', justifyContent: 'space-between' },
  gateStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  nabrollCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.blueSoft,
    backgroundColor: colors.blueSoft,
    padding: spacing.md,
  },
  nabrollIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.canvasDeep,
    padding: spacing.md,
  },
  stampRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  stampSeal: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.emeraldFaint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  successSeal: {
    width: 52,
    height: 52,
    borderRadius: 17,
    backgroundColor: colors.emeraldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successNote: {
    borderRadius: radius.md,
    backgroundColor: colors.canvasDeep,
    padding: spacing.md,
  },
  gateBannerStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  securedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.emeraldSoft,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  floorScale: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  sequencePreviewCard: {
    marginTop: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  seqTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  seqBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.blueSoft,
    padding: spacing.md,
  },
  previewQr: {
    backgroundColor: colors.white,
    borderRadius: radius.xs,
    padding: 5,
  },
  seqBalanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 2,
  },
});
