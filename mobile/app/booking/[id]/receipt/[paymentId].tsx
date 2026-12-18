import { useQuery } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowUpRight,
  BadgeCheck,
  Copy,
  MessageCircle,
  Printer,
  Share2,
  ShieldCheck,
} from 'lucide-react-native';
import React, { useState } from 'react';
import { Linking, Platform, RefreshControl, StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { TrustRow } from '@/src/components/patterns';
import {
  AppText,
  Badge,
  Button,
  Card,
  Divider,
  ErrorView,
  KeyValue,
  PageHeader,
  ProgressBar,
  Screen,
  Skeleton,
} from '@/src/components/ui';
import { useToast } from '@/src/context/ToastContext';
import { api } from '@/src/lib/api';
import {
  formatDateTime,
  formatNaira,
  methodLabel,
  paymentTypeLabel,
  percent,
  staffCode,
} from '@/src/lib/format';
import { colors, radius, shadows, spacing } from '@/src/theme';
import type { ReceiptData } from '@/src/types';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildReceiptHtml(r: ReceiptData): string {
  const isRefund = r.payment.type === 'refund';
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #10212F; background: #F7F3EA; margin: 0; padding: 24px; }
  .sheet { max-width: 560px; margin: 0 auto; background: #FFFFFF; border-radius: 16px; border: 1px solid #E8E1D3; overflow: hidden; }
  .head { background: #0D1B2A; color: #FFFFFF; padding: 24px; }
  .brand { font-size: 22px; font-weight: 700; margin: 0; }
  .sub { font-size: 12px; color: rgba(255,255,255,0.68); margin-top: 4px; }
  .pill { display: inline-block; margin-top: 12px; padding: 4px 10px; border-radius: 999px; background: #C9A227; color: #0D1B2A; font-size: 11px; font-weight: 700; }
  .body { padding: 24px; }
  .amtBox { background: #EFF8F4; border-radius: 12px; padding: 16px; margin-bottom: 18px; }
  .amtLabel { font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #0A4C42; font-weight: 700; }
  .amt { font-size: 28px; font-weight: 700; color: ${isRefund ? '#C9544A' : '#0A4C42'}; margin-top: 4px; }
  .row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #E8E1D3; font-size: 13px; }
  .row:last-child { border-bottom: none; }
  .lbl { color: #78838D; }
  .val { font-weight: 600; text-align: right; }
  .foot { background: #FBF8F2; padding: 16px 24px; font-size: 11px; color: #78838D; border-top: 1px solid #E8E1D3; }
</style>
</head>
<body>
  <div class="sheet">
    <div class="head">
      <div class="brand">${escapeHtml(r.company.name)}</div>
      <div class="sub">${escapeHtml(r.company.address)} · ${escapeHtml(r.company.phone)}</div>
      <div class="pill">OFFICIAL RECEIPT · ${escapeHtml(r.receipt_number)}</div>
    </div>
    <div class="body">
      <div class="amtBox">
        <div class="amtLabel">${escapeHtml(paymentTypeLabel(r.payment.type))}</div>
        <div class="amt">${isRefund ? '-' : ''}${escapeHtml(formatNaira(r.payment.amount))}</div>
        <div class="sub" style="color:#3A4E5E">${escapeHtml(formatDateTime(r.issued_at))} · ${escapeHtml(methodLabel(r.payment.method))}</div>
      </div>
      <div class="row"><span class="lbl">Client</span><span class="val">${escapeHtml(r.client.name)}</span></div>
      <div class="row"><span class="lbl">Phone</span><span class="val">${escapeHtml(r.client.phone)}</span></div>
      <div class="row"><span class="lbl">Package</span><span class="val">${escapeHtml(r.booking.package)} (${r.booking.travellers_count})</span></div>
      <div class="row"><span class="lbl">Booking Ref</span><span class="val">${escapeHtml(r.booking.reference)}</span></div>
      <div class="row"><span class="lbl">Manifest Tag</span><span class="val">${escapeHtml(r.booking.tag_number ?? 'Not issued')}</span></div>
      <div class="row"><span class="lbl">Settlement Ref</span><span class="val">${escapeHtml(r.payment.reference ?? '—')}</span></div>
      <div class="row"><span class="lbl">Attending Staff</span><span class="val">${escapeHtml(r.staff ? `${r.staff.name} (${staffCode(r.staff.id)})` : 'Desk Staff')}</span></div>
      <div class="row"><span class="lbl">Contracted Total</span><span class="val">${escapeHtml(formatNaira(r.summary.total_amount))}</span></div>
      <div class="row"><span class="lbl">Total Settled</span><span class="val">${escapeHtml(formatNaira(r.summary.amount_paid))}</span></div>
      <div class="row"><span class="lbl">Remaining Balance</span><span class="val">${escapeHtml(formatNaira(r.summary.balance))}</span></div>
    </div>
    <div class="foot">
      Verification key: ${escapeHtml(r.qr_payload)}
    </div>
  </div>
</body>
</html>`;
}

export default function ReceiptScreen() {
  const { id, paymentId } = useLocalSearchParams<{ id: string; paymentId: string }>();
  const bookingId = Number(id);
  const numericPaymentId = Number(paymentId);
  const router = useRouter();
  const toast = useToast();
  const [printing, setPrinting] = useState(false);
  const [sharing, setSharing] = useState(false);

  const receiptQuery = useQuery({
    queryKey: ['receipt', numericPaymentId],
    queryFn: () => api.payments.receipt(numericPaymentId),
    enabled: Number.isFinite(numericPaymentId),
  });

  const receipt = receiptQuery.data;

  const handlePrint = async () => {
    if (!receipt) return;
    setPrinting(true);
    try {
      await Print.printAsync({ html: buildReceiptHtml(receipt) });
    } catch (err: any) {
      toast.showToast(err?.message ?? 'Could not open print preview.', 'error');
    } finally {
      setPrinting(false);
    }
  };

  const handleSharePdf = async () => {
    if (!receipt) return;
    setSharing(true);
    try {
      if (Platform.OS === 'web') {
        await Clipboard.setStringAsync(receipt.share_text);
        toast.showToast('Receipt summary copied to clipboard.', 'success');
        return;
      }
      const { uri } = await Print.printToFileAsync({ html: buildReceiptHtml(receipt) });
      const available = await Sharing.isAvailableAsync();
      if (available) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: `Receipt ${receipt.receipt_number}`,
        });
      } else {
        await Clipboard.setStringAsync(receipt.share_text);
        toast.showToast('Receipt text copied to clipboard.', 'success');
      }
    } catch (err: any) {
      toast.showToast(err?.message ?? 'Could not share receipt.', 'error');
    } finally {
      setSharing(false);
    }
  };

  const handleCopy = async () => {
    if (!receipt) return;
    await Clipboard.setStringAsync(receipt.share_text);
    toast.showToast('Receipt text copied.', 'success');
  };

  if (receiptQuery.isLoading) {
    return (
      <Screen>
        <PageHeader title="Official receipt" eyebrow="Cash desk" onBack={() => router.back()} />
        <Skeleton height={220} radius={radius.lg} />
        <View style={{ height: spacing.md }} />
        <Skeleton height={260} radius={radius.lg} />
      </Screen>
    );
  }

  if (receiptQuery.isError || !receipt) {
    return (
      <Screen>
        <PageHeader title="Official receipt" eyebrow="Cash desk" onBack={() => router.back()} />
        <ErrorView
          message={(receiptQuery.error as Error)?.message ?? 'Receipt not found.'}
          onRetry={() => void receiptQuery.refetch()}
        />
      </Screen>
    );
  }

  const isRefund = receipt.payment.type === 'refund';
  const progress = percent(receipt.summary.amount_paid, receipt.summary.total_amount);

  return (
    <Screen
      bottomSpace={spacing.xxxl}
      refreshControl={
        <RefreshControl
          refreshing={receiptQuery.isRefetching}
          onRefresh={() => void receiptQuery.refetch()}
          tintColor={colors.emerald}
          colors={[colors.emerald]}
        />
      }>
      <PageHeader
        title="Official receipt"
        eyebrow={receipt.receipt_number}
        subtitle={receipt.company.name}
        onBack={() => router.back()}
      />

      <Card padded={false} style={styles.receiptCard}>
        <View style={styles.receiptHead}>
          <View style={styles.headTop}>
            <View style={{ flex: 1 }}>
              <AppText variant="eyebrow" color="rgba(255,255,255,0.6)">
                {receipt.company.name}
              </AppText>
              <AppText variant="h2" color={colors.white} style={{ marginTop: 2 }}>
                {receipt.receipt_number}
              </AppText>
              <AppText variant="caption" color="rgba(255,255,255,0.6)">
                {formatDateTime(receipt.issued_at)}
              </AppText>
            </View>
            <Badge label="Verified" tone="gold" icon={BadgeCheck} size="sm" />
          </View>

          <View style={styles.amountBanner}>
            <View style={{ flex: 1 }}>
              <AppText variant="caption" color="rgba(255,255,255,0.6)">
                {paymentTypeLabel(receipt.payment.type)} · {methodLabel(receipt.payment.method)}
              </AppText>
              <AppText
                variant="amount"
                color={isRefund ? colors.coralSoft : colors.gold}
                style={{ fontSize: 28, lineHeight: 33 }}>
                {isRefund ? '−' : ''}
                {formatNaira(receipt.payment.amount)}
              </AppText>
            </View>
            <View style={styles.qrWrap}>
              <QRCode
                value={receipt.qr_payload}
                size={68}
                color={colors.navy}
                backgroundColor={colors.white}
              />
            </View>
          </View>
        </View>

        <View style={styles.receiptBody}>
          <KeyValue label="Traveller" value={receipt.client.name} />
          <KeyValue label="Phone" value={receipt.client.phone} />
          <KeyValue
            label="Package"
            value={`${receipt.booking.package} · ${receipt.booking.travellers_count} traveller${receipt.booking.travellers_count === 1 ? '' : 's'}`}
          />
          <KeyValue label="Booking reference" value={receipt.booking.reference} />
          <KeyValue
            label="Manifest tag"
            value={receipt.booking.tag_number ?? 'Pending deposit floor'}
            valueColor={receipt.booking.tag_number ? colors.emeraldDeep : colors.muted}
          />
          <KeyValue
            label="Settlement ref"
            value={receipt.payment.reference ?? '—'}
          />
          <KeyValue
            label="Posted by"
            value={
              receipt.staff
                ? `${receipt.staff.name} (${staffCode(receipt.staff.id)})`
                : 'Desk staff'
            }
            last
          />

          <Divider style={{ marginVertical: spacing.md }} />

          <View style={{ gap: spacing.sm }}>
            <View style={styles.summaryRow}>
              <AppText variant="caption">Contracted</AppText>
              <AppText variant="bodyStrong">{formatNaira(receipt.summary.total_amount)}</AppText>
            </View>
            <View style={styles.summaryRow}>
              <AppText variant="caption">Total settled</AppText>
              <AppText variant="bodyStrong" color={colors.emeraldDeep}>
                {formatNaira(receipt.summary.amount_paid)}
              </AppText>
            </View>
            <View style={styles.summaryRow}>
              <AppText variant="caption">Remaining balance</AppText>
              <AppText
                variant="bodyStrong"
                color={receipt.summary.balance > 0 ? colors.coral : colors.emeraldDeep}>
                {formatNaira(receipt.summary.balance)}
              </AppText>
            </View>
            <ProgressBar
              value={progress}
              height={7}
              color={progress >= 100 ? colors.navy : colors.emerald}
            />
          </View>
        </View>

        <View style={styles.receiptFoot}>
          <ShieldCheck size={14} color={colors.emerald} />
          <AppText variant="caption" style={{ flex: 1 }}>
            {receipt.company.address} · {receipt.company.phone}
          </AppText>
        </View>
      </Card>

      <View style={styles.actionsGrid}>
        <Button
          label="Send on WhatsApp"
          variant="primary"
          icon={MessageCircle}
          onPress={() => void Linking.openURL(receipt.whatsapp_url)}
        />
        <View style={styles.twoCol}>
          <Button
            label="Print receipt"
            variant="secondary"
            icon={Printer}
            loading={printing}
            onPress={() => void handlePrint()}
            style={{ flex: 1 }}
          />
          <Button
            label={Platform.OS === 'web' ? 'Copy summary' : 'Share PDF'}
            variant="secondary"
            icon={Platform.OS === 'web' ? Copy : Share2}
            loading={sharing}
            onPress={() => void (Platform.OS === 'web' ? handleCopy() : handleSharePdf())}
            style={{ flex: 1 }}
          />
        </View>
        <View style={styles.twoCol}>
          <Button
            label="Client dossier"
            variant="ghost"
            iconRight={ArrowUpRight}
            onPress={() => router.push(`/client/${receipt.client.id}`)}
            style={{ flex: 1 }}
          />
          {Number.isFinite(bookingId) ? (
            <Button
              label="Full booking"
              variant="ghost"
              iconRight={ArrowUpRight}
              onPress={() => router.push(`/booking/${bookingId}`)}
              style={{ flex: 1 }}
            />
          ) : null}
        </View>
      </View>

      <TrustRow />
    </Screen>
  );
}

const styles = StyleSheet.create({
  receiptCard: { overflow: 'hidden', ...shadows.card },
  receiptHead: {
    backgroundColor: colors.navy,
    padding: spacing.lg,
    gap: spacing.lg,
  },
  headTop: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  amountBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    padding: spacing.md,
  },
  qrWrap: { backgroundColor: colors.white, borderRadius: radius.sm, padding: 6 },
  receiptBody: { padding: spacing.lg },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  receiptFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surfaceAlt,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  actionsGrid: { gap: spacing.sm, marginTop: spacing.lg },
  twoCol: { flexDirection: 'row', gap: spacing.sm },
});
