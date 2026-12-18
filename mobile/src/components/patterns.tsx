import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  BadgeCheck,
  Banknote,
  Briefcase,
  CalendarDays,
  Check,
  CheckCircle2,
  Compass,
  CreditCard,
  FileCheck2,
  Heart,
  Hotel,
  Info,
  Landmark,
  MoonStar,
  Plane,
  ShieldCheck,
  Smartphone,
  Sun,
  Users,
  Wallet,
} from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import {
  AppText,
  Avatar,
  Badge,
  Card,
  Logo,
  ProgressBar,
  type BadgeTone,
  type IconComponent,
} from '@/src/components/ui';
import {
  formatDate,
  formatDateTime,
  formatNaira,
  methodLabel,
  paymentTypeLabel,
  percent,
  roleLabel,
  titleCase,
} from '@/src/lib/format';
import { colors, fonts, radius, shadows, spacing, statusMeta } from '@/src/theme';
import type { Booking, Client, PackageType, Payment, TravelStatus, User } from '@/src/types';

export function StaffHeader({
  user,
  onProfile,
}: {
  user: User | null;
  onProfile?: () => void;
}) {
  const code = user ? `STF-${String(user.id).padStart(3, '0')}` : 'STF';
  const shortName = user?.name ?? 'Desk Staff';
  return (
    <View style={styles.staffHeader}>
      <Logo compact />
      <View style={styles.staffHeaderRight}>
        <View style={styles.staffBadge}>
          <ShieldCheck size={11} color={colors.goldDeep} strokeWidth={2.4} />
          <AppText variant="label" color={colors.inkSoft} style={{ fontSize: 9 }} numberOfLines={1}>
            {shortName} · {code}
          </AppText>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open staff profile"
          onPress={onProfile}
          hitSlop={6}>
          <Avatar name={shortName} size={38} />
        </Pressable>
      </View>
    </View>
  );
}

export function TagCard({
  tagNumber,
  qrPayload,
  issuedAt,
  balance,
  pending,
}: {
  tagNumber: string | null;
  qrPayload?: string | null;
  issuedAt?: string | null;
  balance?: number;
  pending?: boolean;
}) {
  return (
    <View style={styles.tagCard}>
      <View style={styles.tagHeader}>
        <View style={styles.tagSeal}>
          <ShieldCheck size={17} color={colors.navy} strokeWidth={2.3} />
        </View>
        <View style={{ flex: 1 }}>
          <AppText variant="eyebrow" color="rgba(255,255,255,0.55)">
            Official manifest tag
          </AppText>
          <AppText variant="h2" color={tagNumber ? colors.white : 'rgba(255,255,255,0.7)'}>
            {tagNumber ?? 'Not issued'}
          </AppText>
        </View>
        <Badge
          label={tagNumber ? 'Validated' : 'Locked'}
          tone={tagNumber ? 'gold' : 'neutral'}
          size="sm"
          icon={tagNumber ? BadgeCheck : undefined}
        />
      </View>
      <View style={styles.tagBody}>
        <View style={{ flex: 1, gap: 4 }}>
          <AppText variant="caption" color="rgba(255,255,255,0.52)">
            {pending
              ? 'Issued once the 30% deposit floor is met.'
              : issuedAt
                ? `Issued ${formatDate(issuedAt, 'long')}`
                : 'Sequence allocated on deposit confirmation.'}
          </AppText>
          {balance !== undefined ? (
            <View style={styles.tagBalance}>
              <AppText variant="caption" color="rgba(255,255,255,0.52)">
                Unsettled balance
              </AppText>
              <AppText variant="amountSmall" color={colors.gold}>
                {formatNaira(balance)}
              </AppText>
            </View>
          ) : null}
        </View>
        {qrPayload ? (
          <View style={styles.qrBox}>
            <QRCode value={qrPayload} size={64} color={colors.navy} backgroundColor={colors.white} />
          </View>
        ) : null}
      </View>
    </View>
  );
}

export function LedgerRow({
  payment,
  onPress,
}: {
  payment: Payment;
  onPress?: () => void;
}) {
  const isRefund = payment.type === 'refund';
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.ledgerRow, pressed && { opacity: 0.82 }]}>
      <View
        style={[
          styles.ledgerRail,
          { backgroundColor: isRefund ? colors.coral : colors.emerald },
        ]}
      />
      <View style={{ flex: 1, gap: 2 }}>
        <View style={styles.ledgerTop}>
          <AppText variant="bodyStrong" style={{ fontSize: 14 }}>
            {paymentTypeLabel(payment.type)}
          </AppText>
          <AppText
            variant="bodyStrong"
            color={isRefund ? colors.coral : colors.emeraldDeep}
            style={{ fontSize: 14 }}>
            {isRefund ? '−' : '+'}
            {formatNaira(payment.amount)}
          </AppText>
        </View>
        <AppText variant="caption">
          {formatDateTime(payment.paid_at)} · {methodLabel(payment.method)}
        </AppText>
        {payment.reference ? (
          <AppText variant="caption" style={{ fontSize: 11 }}>
            Ref {payment.reference}
          </AppText>
        ) : null}
        <View style={styles.ledgerFooter}>
          <View style={styles.verifiedPill}>
            <BadgeCheck size={11} color={colors.emerald} strokeWidth={2.6} />
            <AppText variant="label" color={colors.emeraldDeep} style={{ fontSize: 10 }}>
              Verified
            </AppText>
          </View>
          <AppText variant="caption" numberOfLines={1} style={{ fontSize: 11 }}>
            {payment.receipt_number ?? 'Receipt pending'}
            {payment.staff ? ` · posted by ${payment.staff.name}` : ''}
          </AppText>
        </View>
      </View>
      {onPress ? <ArrowUpRight size={15} color={colors.muted} /> : null}
    </Pressable>
  );
}

export function StatusBadge({
  status,
  size = 'md',
}: {
  status: string;
  size?: 'sm' | 'md';
}) {
  const meta = statusMeta[status] ?? { label: titleCase(status), tone: 'neutral' as BadgeTone };
  return <Badge label={meta.label} tone={meta.tone} dot size={size} />;
}

export function PackageIcon({
  code,
  size = 20,
  color = colors.emerald,
}: {
  code?: string;
  size?: number;
  color?: string;
}) {
  const Icon =
    {
      UMR: MoonStar,
      HAJ: Landmark,
      SAF: Compass,
      HON: Heart,
      HOL: Sun,
      COR: Briefcase,
    }[code?.toUpperCase() ?? ''] ?? Compass;
  return <Icon size={size} color={color} strokeWidth={2} />;
}

export function ClientRow({
  client,
  onPress,
  compact,
}: {
  client: Client;
  onPress?: () => void;
  compact?: boolean;
}) {
  const booking = client.latest_booking;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.clientRow,
        compact && styles.clientRowCompact,
        pressed && { opacity: 0.86 },
      ]}>
      <Avatar name={client.name} size={compact ? 42 : 48} />
      <View style={styles.clientBody}>
        <View style={styles.clientTitleRow}>
          <AppText variant="bodyStrong" numberOfLines={1} style={styles.clientName}>
            {client.name}
          </AppText>
          {booking ? <StatusBadge status={booking.status} size="sm" /> : null}
        </View>
        <AppText variant="caption" numberOfLines={1}>
          {client.phone}
          {booking ? ` · ${booking.package.name}` : ' · No package yet'}
        </AppText>
        <View style={styles.clientMetaRow}>
          {booking?.tag_number ? (
            <Badge label={booking.tag_number} tone="gold" mono size="sm" />
          ) : (
            <Badge label="No tag" tone="neutral" size="sm" />
          )}
          {booking ? (
            <AppText variant="caption" numberOfLines={1} style={styles.clientBalance}>
              {booking.balance > 0 ? `${formatNaira(booking.balance, { compact: true })} due` : 'Paid in full'}
            </AppText>
          ) : null}
        </View>
        {booking && !compact ? (
          <ProgressBar
            value={booking.progress_percent}
            height={4}
            color={booking.progress_percent >= 100 ? colors.navy : colors.emerald}
            style={{ marginTop: spacing.sm }}
          />
        ) : null}
      </View>
      <View style={styles.clientArrow}>
        <ArrowUpRight size={16} color={colors.muted} strokeWidth={2} />
      </View>
    </Pressable>
  );
}

const methodIcon: Record<string, IconComponent> = {
  cash: Banknote,
  transfer: Landmark,
  card: CreditCard,
  pos: Wallet,
  ussd: Smartphone,
};

export function PaymentRow({
  payment,
  onPress,
  showBooking,
}: {
  payment: Payment;
  onPress?: () => void;
  showBooking?: boolean;
}) {
  const isRefund = payment.type === 'refund';
  const Icon = methodIcon[payment.method] ?? Wallet;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.paymentRow, pressed && { opacity: 0.82 }]}>
      <View
        style={[
          styles.paymentIcon,
          { backgroundColor: isRefund ? colors.coralSoft : colors.emeraldFaint },
        ]}>
        {isRefund ? (
          <ArrowDownLeft size={18} color={colors.coral} strokeWidth={2.2} />
        ) : (
          <Icon size={18} color={colors.emerald} strokeWidth={2} />
        )}
      </View>
      <View style={{ flex: 1 }}>
        <AppText variant="bodyStrong" style={{ fontSize: 14 }}>
          {paymentTypeLabel(payment.type)}
        </AppText>
        <AppText variant="caption" numberOfLines={1}>
          {formatDate(payment.paid_at)} · {methodLabel(payment.method)}
          {payment.reference ? ` · ${payment.reference}` : ''}
        </AppText>
        {showBooking && payment.booking?.tag_number ? (
          <AppText variant="caption" color={colors.goldDeep} style={{ marginTop: 1 }}>
            {payment.booking.tag_number}
          </AppText>
        ) : null}
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <AppText
          variant="bodyStrong"
          color={isRefund ? colors.coral : colors.emeraldDeep}
          style={{ fontSize: 14 }}>
          {isRefund ? '−' : '+'}
          {formatNaira(payment.amount, { compact: true })}
        </AppText>
        {payment.receipt_number ? (
          <AppText variant="caption" style={{ fontSize: 10 }}>
            {payment.receipt_number}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

export function PackageCard({
  pkg,
  selected,
  onPress,
  compact,
  showSlots = true,
}: {
  pkg: PackageType;
  selected?: boolean;
  onPress?: () => void;
  compact?: boolean;
  showSlots?: boolean;
}) {
  const accent = pkg.accent_color || colors.emerald;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.packageCard,
        compact && styles.packageCardCompact,
        selected && { borderColor: accent, backgroundColor: colors.emeraldFaint },
        pressed && { opacity: 0.9 },
      ]}>
      <View style={[styles.packageIcon, { backgroundColor: `${accent}18` }]}>
        <PackageIcon code={pkg.code} size={compact ? 19 : 23} color={accent} />
      </View>
      <View style={{ flex: 1 }}>
        <View style={styles.packageTitleRow}>
          <AppText variant="h3" style={{ fontSize: 16 }}>
            {pkg.name}
          </AppText>
          {selected ? (
            <View style={[styles.selectedTick, { backgroundColor: accent }]}>
              <Check size={11} color={colors.white} strokeWidth={3} />
            </View>
          ) : null}
        </View>
        <AppText variant="caption" numberOfLines={compact ? 1 : 2}>
          {pkg.tagline}
        </AppText>
        <View style={styles.packageMeta}>
          <AppText variant="bodyStrong" color={colors.ink} style={{ fontSize: 14 }}>
            {formatNaira(pkg.base_price, { compact: true })}
            <AppText variant="caption"> / person</AppText>
          </AppText>
          {showSlots ? (
            <Badge
              label={`${pkg.slots_remaining} slots`}
              tone={pkg.slots_remaining <= 5 ? 'coral' : 'neutral'}
              size="sm"
            />
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

export function BookingProgress({
  booking,
  dark,
  showLabels = true,
}: {
  booking: Booking;
  dark?: boolean;
  showLabels?: boolean;
}) {
  const progress = booking.progress_percent ?? percent(booking.amount_paid, booking.total_amount);
  return (
    <View style={{ gap: spacing.sm }}>
      {showLabels ? (
        <View style={styles.progressLabels}>
          <View>
            <AppText variant="caption" color={dark ? 'rgba(255,255,255,0.55)' : colors.muted}>
              Paid
            </AppText>
            <AppText variant="bodyStrong" color={dark ? colors.white : colors.ink}>
              {formatNaira(booking.amount_paid)}
            </AppText>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <AppText variant="caption" color={dark ? 'rgba(255,255,255,0.55)' : colors.muted}>
              Balance
            </AppText>
            <AppText variant="bodyStrong" color={dark ? colors.gold : colors.ink}>
              {formatNaira(booking.balance)}
            </AppText>
          </View>
        </View>
      ) : null}
      <ProgressBar
        value={progress}
        height={dark ? 8 : 7}
        color={progress >= 100 ? colors.gold : dark ? colors.gold : colors.emerald}
        trackColor={dark ? 'rgba(255,255,255,0.12)' : colors.canvasDeep}
      />
      <View style={styles.progressFooter}>
        <AppText variant="caption" color={dark ? 'rgba(255,255,255,0.58)' : colors.muted}>
          {progress}% of {formatNaira(booking.total_amount, { compact: true })}
        </AppText>
        <AppText variant="caption" color={dark ? 'rgba(255,255,255,0.58)' : colors.muted}>
          {booking.deposit_paid ? 'Deposit received' : `${booking.deposit_percent}% deposit required`}
        </AppText>
      </View>
    </View>
  );
}

export function TravelStatusRow({
  type,
  status,
  onPress,
}: {
  type: 'visa' | 'flight' | 'hotel';
  status: TravelStatus;
  onPress?: () => void;
}) {
  const meta = {
    visa: { label: 'Visa', icon: FileCheck2 },
    flight: { label: 'Flight', icon: Plane },
    hotel: { label: 'Hotel', icon: Hotel },
  }[type];
  const Icon = meta.icon;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.travelRow, pressed && { opacity: 0.82 }]}>
      <View style={styles.travelIcon}>
        <Icon size={16} color={colors.emerald} strokeWidth={2} />
      </View>
      <AppText variant="bodyStrong" style={{ flex: 1, fontSize: 13 }}>
        {meta.label}
      </AppText>
      <StatusBadge status={status} size="sm" />
      <ArrowUpRight size={14} color={colors.muted} />
    </Pressable>
  );
}

export function InfoBanner({
  tone = 'info',
  title,
  message,
  icon,
}: {
  tone?: 'info' | 'warning' | 'success' | 'danger';
  title?: string;
  message: string;
  icon?: IconComponent;
}) {
  const palette = {
    info: { bg: colors.blueSoft, fg: colors.blue, icon: Info },
    warning: { bg: colors.goldSoft, fg: colors.goldDeep, icon: AlertTriangle },
    success: { bg: colors.emeraldSoft, fg: colors.emeraldDeep, icon: CheckCircle2 },
    danger: { bg: colors.coralSoft, fg: colors.coral, icon: AlertTriangle },
  }[tone];
  const Icon = icon ?? palette.icon;
  return (
    <View style={[styles.banner, { backgroundColor: palette.bg }]}>
      <Icon size={18} color={palette.fg} strokeWidth={2.2} />
      <View style={{ flex: 1 }}>
        {title ? (
          <AppText variant="bodyStrong" color={palette.fg} style={{ fontSize: 13 }}>
            {title}
          </AppText>
        ) : null}
        <AppText variant="small" color={palette.fg} style={{ fontSize: 12, lineHeight: 17 }}>
          {message}
        </AppText>
      </View>
    </View>
  );
}

export function TrustRow() {
  return (
    <View style={styles.trustRow}>
      <ShieldCheck size={14} color={colors.muted} strokeWidth={2} />
      <AppText variant="caption">Staff-only workspace · Every action is audit logged</AppText>
    </View>
  );
}

export function PackageMini({
  booking,
  onPress,
}: {
  booking: Booking;
  onPress?: () => void;
}) {
  return (
    <Card onPress={onPress} style={styles.packageMini}>
      <View style={styles.packageMiniTop}>
        <View style={styles.packageMiniIcon}>
          <PackageIcon code={booking.package.code} size={17} />
        </View>
        <View style={{ flex: 1 }}>
          <AppText variant="bodyStrong" style={{ fontSize: 13 }}>
            {booking.package.name}
          </AppText>
          <AppText variant="caption">
            {booking.travellers_count} traveller{booking.travellers_count === 1 ? '' : 's'}
            {booking.departure_date ? ` · ${formatDate(booking.departure_date, 'short')}` : ''}
          </AppText>
        </View>
        <StatusBadge status={booking.status} size="sm" />
      </View>
      {booking.tag_number ? (
        <Badge label={booking.tag_number} tone="gold" mono size="sm" style={{ marginTop: spacing.sm }} />
      ) : null}
    </Card>
  );
}

export function BookingMeta({ booking }: { booking: Booking }) {
  return (
    <View style={styles.bookingMeta}>
      <View style={styles.bookingMetaItem}>
        <Users size={14} color={colors.muted} />
        <AppText variant="caption">
          {booking.travellers_count} traveller{booking.travellers_count === 1 ? '' : 's'}
        </AppText>
      </View>
      <View style={styles.bookingMetaItem}>
        <CalendarDays size={14} color={colors.muted} />
        <AppText variant="caption">
          {booking.departure_date ? formatDate(booking.departure_date, 'short') : 'No date'}
        </AppText>
      </View>
      <View style={styles.bookingMetaItem}>
        <Wallet size={14} color={colors.muted} />
        <AppText variant="caption">{formatNaira(booking.total_amount, { compact: true })}</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  clientRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    padding: spacing.md + 2,
  },
  clientRowCompact: { paddingVertical: spacing.md, paddingHorizontal: spacing.md },
  clientBody: { flex: 1, gap: 1 },
  clientTitleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  clientName: { flex: 1, fontSize: 14 },
  clientMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: 4,
  },
  clientBalance: { fontSize: 11 },
  clientArrow: { paddingTop: 4 },
  paymentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  paymentIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  packageCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  packageCardCompact: { padding: spacing.md },
  packageIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  packageTitleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  selectedTick: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  packageMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  progressLabels: { flexDirection: 'row', justifyContent: 'space-between' },
  progressFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  travelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm + 2,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  travelIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: colors.emeraldFaint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  trustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.md,
  },
  packageMini: { padding: spacing.md },
  packageMiniTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  packageMiniIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: colors.emeraldFaint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookingMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  bookingMetaItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  staffHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  staffHeaderRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  staffBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    maxWidth: 150,
  },
  tagCard: {
    backgroundColor: colors.navy,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.lg,
    overflow: 'hidden',
    ...shadows.card,
  },
  tagHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  tagSeal: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagBody: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.md },
  tagBalance: { gap: 1, marginTop: spacing.xs },
  qrBox: { backgroundColor: colors.white, borderRadius: radius.sm, padding: 6 },
  ledgerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  ledgerRail: { width: 3, alignSelf: 'stretch', borderRadius: 2, marginTop: 2 },
  ledgerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  ledgerFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.emeraldSoft,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
});
