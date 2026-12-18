import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowUpRight,
  BadgeCheck,
  Bell,
  CalendarDays,
  CreditCard,
  Edit3,
  FileCheck2,
  FileText,
  Hotel,
  MessageCircle,
  Plane,
  RotateCcw,
  ShieldAlert,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react-native';
import React, { useState } from 'react';
import { Linking, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import {
  BookingMeta,
  BookingProgress,
  InfoBanner,
  LedgerRow,
  StatusBadge,
  TagCard,
  TravelStatusRow,
  TrustRow,
} from '@/src/components/patterns';
import {
  AppText,
  Avatar,
  Badge,
  Button,
  Card,
  Chip,
  DatePickerField,
  Divider,
  EmptyState,
  ErrorView,
  IconButton,
  Input,
  KeyValue,
  PageHeader,
  Screen,
  SectionHeader,
  Sheet,
  Skeleton,
} from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';
import { ApiError, api } from '@/src/lib/api';
import {
  documentTypeLabel,
  fileSize,
  formatDate,
  formatDateTime,
  formatNaira,
  staffCode,
  tagQrPayload,
  titleCase,
} from '@/src/lib/format';
import { colors, radius, spacing } from '@/src/theme';
import type { PaymentMethod, Season, TravelStatus, TripType } from '@/src/types';

const visaOptions: TravelStatus[] = ['pending', 'submitted', 'approved', 'rejected'];
const flightOptions: TravelStatus[] = ['pending', 'booked', 'ticketed', 'flown'];
const hotelOptions: TravelStatus[] = ['pending', 'reserved', 'confirmed'];
const seasonOptions: Season[] = ['low', 'regular', 'high', 'peak'];
const tripTypeOptions: { label: string; value: TripType | null }[] = [
  { label: 'Round trip', value: 'round_trip' },
  { label: 'One way', value: 'one_way' },
  { label: 'Not set', value: null },
];
const refundMethods: PaymentMethod[] = ['transfer', 'cash', 'pos', 'card', 'ussd'];

export default function BookingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const bookingId = Number(id);
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { hasRole, canRefund } = useAuth();
  const canEdit = hasRole('manager', 'agent');

  const bookingQuery = useQuery({
    queryKey: ['booking', bookingId],
    queryFn: () => api.bookings.get(bookingId),
    enabled: Number.isFinite(bookingId),
  });

  const booking = bookingQuery.data;

  const airlinesQuery = useQuery({
    queryKey: ['airlines'],
    queryFn: () => api.airlines.list(),
  });
  const hotelsQuery = useQuery({
    queryKey: ['hotels'],
    queryFn: () => api.hotels.list(),
  });

  // Travel sheet state
  const [travelOpen, setTravelOpen] = useState(false);
  const [visa, setVisa] = useState<TravelStatus>('pending');
  const [flight, setFlight] = useState<TravelStatus>('pending');
  const [hotel, setHotel] = useState<TravelStatus>('pending');
  const [travelNote, setTravelNote] = useState('');
  const [travelError, setTravelError] = useState<string | null>(null);

  // Edit booking sheet state
  const [editOpen, setEditOpen] = useState(false);
  const [travellers, setTravellers] = useState('1');
  const [season, setSeason] = useState<Season>('regular');
  const [airlineId, setAirlineId] = useState<number | null>(null);
  const [hotelId, setHotelId] = useState<number | null>(null);
  const [tripType, setTripType] = useState<TripType | null>(null);
  const [departureDate, setDepartureDate] = useState('');
  const [returnDate, setReturnDate] = useState('');
  const [bookingNotes, setBookingNotes] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  // Reminder sheet state
  const [reminderOpen, setReminderOpen] = useState(false);
  const [reminderChannel, setReminderChannel] = useState<'whatsapp' | 'sms'>('whatsapp');
  const [reminderMessage, setReminderMessage] = useState('');

  // Refund / Cancel sheet state
  const [refundOpen, setRefundOpen] = useState(false);
  const [refundAmount, setRefundAmount] = useState('');
  const [refundMethod, setRefundMethod] = useState<PaymentMethod>('transfer');
  const [refundRef, setRefundRef] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [refundError, setRefundError] = useState<string | null>(null);

  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelRefund, setCancelRefund] = useState('0');
  const [cancelMethod, setCancelMethod] = useState<PaymentMethod>('transfer');
  const [cancelRef, setCancelRef] = useState('');
  const [cancelError, setCancelError] = useState<string | null>(null);

  const invalidateAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['booking', bookingId] }),
      queryClient.invalidateQueries({ queryKey: ['bookings'] }),
      queryClient.invalidateQueries({ queryKey: ['clients'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      queryClient.invalidateQueries({ queryKey: ['package-types'] }),
      booking?.client?.id
        ? queryClient.invalidateQueries({ queryKey: ['client', booking.client.id] })
        : Promise.resolve(),
    ]);
  };

  const openTravel = () => {
    if (!booking) return;
    setVisa(booking.visa_status);
    setFlight(booking.flight_status);
    setHotel(booking.hotel_status);
    setTravelNote('');
    setTravelError(null);
    setTravelOpen(true);
  };

  const openEdit = () => {
    if (!booking) return;
    setTravellers(String(booking.travellers_count));
    setSeason(booking.season);
    setAirlineId(booking.airline_id);
    setHotelId(booking.hotel_id);
    setTripType(booking.trip_type);
    setDepartureDate(booking.departure_date ?? '');
    setReturnDate(booking.return_date ?? '');
    setBookingNotes(booking.notes ?? '');
    setEditError(null);
    setEditOpen(true);
  };

  const travelMutation = useMutation({
    mutationFn: () => {
      if (!booking) throw new Error('Booking missing');
      const payload: {
        visa_status?: string;
        flight_status?: string;
        hotel_status?: string;
        note?: string | null;
      } = { note: travelNote.trim() || null };
      if (visa !== booking.visa_status) payload.visa_status = visa;
      if (flight !== booking.flight_status) payload.flight_status = flight;
      if (hotel !== booking.hotel_status) payload.hotel_status = hotel;
      return api.bookings.updateTravel(bookingId, payload);
    },
    onSuccess: async () => {
      setTravelOpen(false);
      await invalidateAll();
      toast.showToast('Travel readiness updated.', 'success');
    },
    onError: (err) => {
      const apiErr = err as ApiError;
      setTravelError(apiErr.firstError() ?? apiErr.message ?? 'Update failed.');
    },
  });

  const editMutation = useMutation({
    mutationFn: () =>
      api.bookings.update(bookingId, {
        travellers_count: Math.max(1, Number(travellers) || 1),
        season,
        airline_id: airlineId,
        hotel_id: hotelId,
        trip_type: tripType,
        departure_date: departureDate.trim() || null,
        return_date: returnDate.trim() || null,
        notes: bookingNotes.trim() || null,
      }),
    onSuccess: async () => {
      setEditOpen(false);
      await invalidateAll();
      toast.showToast('Booking updated.', 'success');
    },
    onError: (err) => {
      const apiErr = err as ApiError;
      setEditError(apiErr.firstError() ?? apiErr.message ?? 'Could not update booking.');
    },
  });

  const reminderMutation = useMutation({
    mutationFn: () =>
      api.bookings.createReminder(bookingId, {
        channel: reminderChannel,
        message: reminderMessage.trim() || null,
      }),
    onSuccess: async (reminder) => {
      setReminderOpen(false);
      setReminderMessage('');
      await Promise.all([
        invalidateAll(),
        queryClient.invalidateQueries({ queryKey: ['reminders'] }),
      ]);
      toast.showToast(`${reminderChannel.toUpperCase()} reminder queued.`, 'success');
      if (reminder.share_url) {
        await Linking.openURL(reminder.share_url);
      }
    },
    onError: (err) => {
      toast.showToast((err as ApiError).message ?? 'Could not queue reminder.', 'error');
    },
  });

  const refundMutation = useMutation({
    mutationFn: () =>
      api.bookings.refund(bookingId, {
        amount: Number(refundAmount.replace(/[^\d.]/g, '')) || 0,
        method: refundMethod,
        reference: refundRef.trim() || null,
        reason: refundReason.trim(),
      }),
    onSuccess: async () => {
      setRefundOpen(false);
      setRefundAmount('');
      setRefundRef('');
      setRefundReason('');
      await invalidateAll();
      toast.showToast('Refund recorded on the ledger.', 'success');
    },
    onError: (err) => {
      const apiErr = err as ApiError;
      setRefundError(apiErr.firstError() ?? apiErr.message ?? 'Refund failed.');
    },
  });

  const cancelMutation = useMutation({
    mutationFn: () =>
      api.bookings.cancel(bookingId, {
        reason: cancelReason.trim(),
        refund_amount: Number(cancelRefund.replace(/[^\d.]/g, '')) || 0,
        method: cancelMethod,
        reference: cancelRef.trim() || null,
      }),
    onSuccess: async () => {
      setCancelOpen(false);
      await invalidateAll();
      toast.showToast('Booking cancelled.', 'info');
    },
    onError: (err) => {
      const apiErr = err as ApiError;
      setCancelError(apiErr.firstError() ?? apiErr.message ?? 'Cancellation failed.');
    },
  });

  if (bookingQuery.isLoading) {
    return (
      <Screen>
        <PageHeader title="Booking" eyebrow="Manifest" onBack={() => router.back()} />
        <Skeleton height={160} radius={radius.lg} />
        <View style={{ height: spacing.md }} />
        <Skeleton height={180} radius={radius.lg} />
      </Screen>
    );
  }

  if (bookingQuery.isError || !booking) {
    return (
      <Screen>
        <PageHeader title="Booking" eyebrow="Manifest" onBack={() => router.back()} />
        <ErrorView
          message={(bookingQuery.error as Error)?.message ?? 'Booking not found.'}
          onRetry={() => void bookingQuery.refetch()}
        />
      </Screen>
    );
  }

  const isClosed = ['cancelled', 'refunded'].includes(booking.status);
  const canPay = !isClosed && booking.balance > 0;
  const payments = booking.payments ?? [];
  const documents = booking.documents ?? [];
  const reminders = booking.reminders ?? [];
  const travelUpdates = booking.travel_updates ?? [];

  return (
    <Screen
      bottomSpace={spacing.xxxl}
      refreshControl={
        <RefreshControl
          refreshing={bookingQuery.isRefetching}
          onRefresh={() => void bookingQuery.refetch()}
          tintColor={colors.emerald}
          colors={[colors.emerald]}
        />
      }>
      <PageHeader
        title={booking.package.name}
        eyebrow={booking.reference}
        subtitle={`${booking.client.name} · ${booking.travellers_count} traveller${booking.travellers_count === 1 ? '' : 's'}`}
        onBack={() => router.back()}
        right={
          canEdit && !isClosed ? (
            <IconButton icon={Edit3} onPress={openEdit} accessibilityLabel="Edit booking" />
          ) : null
        }
      />

      <TagCard
        tagNumber={booking.tag_number}
        qrPayload={booking.tag_number ? tagQrPayload(booking) : null}
        issuedAt={booking.tag_issued_at}
        balance={booking.balance}
        pending={!booking.deposit_paid}
      />

      {booking.status === 'cancelled' ? (
        <View style={{ marginTop: spacing.md }}>
          <InfoBanner
            tone="danger"
            title="Booking cancelled"
            message={booking.cancellation_reason || 'This booking has been cancelled.'}
          />
        </View>
      ) : !booking.deposit_paid && !isClosed ? (
        <View style={{ marginTop: spacing.md }}>
          <InfoBanner
            tone="warning"
            title="Deposit floor not met"
            message={`Collect at least ${formatNaira(booking.minimum_deposit)} (${booking.deposit_percent}%) to unlock the official manifest tag.`}
          />
        </View>
      ) : null}

      <Card style={{ marginTop: spacing.md, gap: spacing.md }}>
        <Pressable
          onPress={() => router.push(`/client/${booking.client.id}`)}
          style={({ pressed }) => [styles.clientHead, pressed && { opacity: 0.8 }]}>
          <Avatar name={booking.client.name} size={46} />
          <View style={{ flex: 1 }}>
            <AppText variant="bodyStrong">{booking.client.name}</AppText>
            <AppText variant="caption">
              {booking.client.phone} · {booking.client.id_type} {booking.client.id_number}
            </AppText>
          </View>
          <StatusBadge status={booking.status} size="sm" />
          <ArrowUpRight size={16} color={colors.muted} />
        </Pressable>

        <Divider />

        <BookingMeta booking={booking} />
        <BookingProgress booking={booking} />

        <View style={styles.keyGrid}>
          <KeyValue label="Rate per person" value={formatNaira(booking.per_person_price)} />
          <KeyValue
            label="Season"
            value={`${titleCase(booking.season)} (${booking.season_multiplier}×)`}
          />
          <KeyValue
            label="Airline"
            value={booking.airline?.name ?? 'Not set'}
            icon={Plane}
          />
          <KeyValue
            label="Hotel"
            value={
              booking.hotel
                ? `${booking.hotel.name}${booking.hotel.city ? ` · ${booking.hotel.city}` : ''}`
                : 'Not set'
            }
            icon={Hotel}
          />
          <KeyValue
            label="Trip type"
            value={booking.trip_type ? titleCase(booking.trip_type) : 'Not set'}
            icon={Plane}
          />
          <KeyValue
            label="Departure"
            value={booking.departure_date ? formatDate(booking.departure_date, 'long') : 'Pending'}
            icon={CalendarDays}
          />
          <KeyValue
            label="Return"
            value={booking.return_date ? formatDate(booking.return_date, 'long') : 'Pending'}
            icon={CalendarDays}
          />
          <KeyValue
            label="Desk agent"
            value={
              booking.staff
                ? `${booking.staff.name} (${staffCode(booking.staff.id)})`
                : 'Unassigned'
            }
            icon={Users}
            last={!booking.notes}
          />
          {booking.notes ? (
            <KeyValue label="Notes" value={booking.notes} icon={FileText} last />
          ) : null}
        </View>

        <View style={styles.actionRow}>
          {canPay ? (
            <Button
              label={booking.deposit_paid ? 'Record tranche' : 'Collect deposit'}
              icon={Wallet}
              onPress={() => router.push(`/booking/${booking.id}/payment`)}
              style={{ flex: 1.2 }}
            />
          ) : null}
          <Button
            label="Send reminder"
            variant="secondary"
            icon={Bell}
            onPress={() => setReminderOpen(true)}
            style={{ flex: 1 }}
          />
        </View>
      </Card>

      <SectionHeader
        title="Travel readiness"
        eyebrow="Visa, flight & hotel"
        actionLabel={canEdit && !isClosed ? 'Update status' : undefined}
        onAction={canEdit && !isClosed ? openTravel : undefined}
      />
      <Card style={{ gap: spacing.xs }}>
        <TravelStatusRow
          type="visa"
          status={booking.visa_status}
          onPress={canEdit && !isClosed ? openTravel : undefined}
        />
        <TravelStatusRow
          type="flight"
          status={booking.flight_status}
          onPress={canEdit && !isClosed ? openTravel : undefined}
        />
        <TravelStatusRow
          type="hotel"
          status={booking.hotel_status}
          onPress={canEdit && !isClosed ? openTravel : undefined}
        />
        {travelUpdates.length > 0 ? (
          <View style={styles.timelineWrap}>
            <AppText variant="eyebrow" style={{ marginBottom: spacing.xs }}>
              Recent updates
            </AppText>
            {travelUpdates.slice(0, 5).map((u) => (
              <View key={u.id} style={styles.timelineItem}>
                <Badge label={`${titleCase(u.type)}: ${titleCase(u.status)}`} tone="blue" size="sm" />
                <View style={{ flex: 1 }}>
                  <AppText variant="caption">
                    {formatDateTime(u.created_at)}
                    {u.updated_by ? ` · ${u.updated_by.name}` : ''}
                  </AppText>
                  {u.notes ? <AppText variant="small">{u.notes}</AppText> : null}
                </View>
              </View>
            ))}
          </View>
        ) : null}
      </Card>

      <SectionHeader
        title="Payment ledger"
        eyebrow={`${payments.length} transaction${payments.length === 1 ? '' : 's'}`}
        actionLabel={canPay ? 'Post payment' : undefined}
        onAction={canPay ? () => router.push(`/booking/${booking.id}/payment`) : undefined}
      />
      <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
        {payments.length === 0 ? (
          <View style={{ paddingVertical: spacing.lg }}>
            <EmptyState
              compact
              icon={CreditCard}
              title="No payments posted yet"
              message="Post the initial deposit to unlock the manifest tag."
              actionLabel={canPay ? 'Collect deposit' : undefined}
              onAction={canPay ? () => router.push(`/booking/${booking.id}/payment`) : undefined}
            />
          </View>
        ) : (
          payments.map((payment) => (
            <LedgerRow
              key={payment.id}
              payment={payment}
              onPress={() => router.push(`/booking/${booking.id}/receipt/${payment.id}`)}
            />
          ))
        )}
      </Card>

      <SectionHeader
        title="Documents & reminders"
        eyebrow="Attachments"
        actionLabel="Client dossier"
        onAction={() => router.push(`/client/${booking.client.id}`)}
      />
      <Card style={{ gap: spacing.md }}>
        <View style={{ gap: spacing.xs }}>
          <AppText variant="label">Documents ({documents.length})</AppText>
          {documents.length === 0 ? (
            <AppText variant="caption">
              Upload passport or photo scans from the client dossier.
            </AppText>
          ) : (
            documents.map((doc) => (
              <Pressable
                key={doc.id}
                onPress={() => void Linking.openURL(doc.download_url)}
                style={styles.attachmentRow}>
                <FileText size={15} color={colors.emerald} />
                <AppText variant="small" style={{ flex: 1 }} numberOfLines={1}>
                  {doc.original_name} ({documentTypeLabel(doc.type)}, {fileSize(doc.size)})
                </AppText>
                <ArrowUpRight size={14} color={colors.muted} />
              </Pressable>
            ))
          )}
        </View>
        <Divider />
        <View style={{ gap: spacing.xs }}>
          <AppText variant="label">Reminders ({reminders.length})</AppText>
          {reminders.length === 0 ? (
            <AppText variant="caption">No balance reminders dispatched yet.</AppText>
          ) : (
            reminders.map((r) => (
              <View key={r.id} style={styles.reminderItem}>
                <View style={styles.reminderTop}>
                  <Badge label={r.channel.toUpperCase()} tone="emerald" size="sm" />
                  <StatusBadge status={r.status} size="sm" />
                  <AppText variant="caption" style={{ flex: 1, textAlign: 'right' }}>
                    {formatDateTime(r.created_at)}
                  </AppText>
                </View>
                <AppText variant="caption" numberOfLines={2}>
                  {r.message}
                </AppText>
              </View>
            ))
          )}
        </View>
      </Card>

      {canRefund && !isClosed ? (
        <View style={styles.dangerZone}>
          {booking.amount_paid > 0 ? (
            <Button
              label="Issue refund"
              variant="secondary"
              icon={RotateCcw}
              onPress={() => {
                setRefundAmount('');
                setRefundReason('');
                setRefundRef('');
                setRefundError(null);
                setRefundOpen(true);
              }}
              style={{ flex: 1 }}
            />
          ) : null}
          <Button
            label="Cancel booking"
            variant="danger"
            icon={XCircle}
            onPress={() => {
              setCancelReason('');
              setCancelRefund('0');
              setCancelRef('');
              setCancelError(null);
              setCancelOpen(true);
            }}
            style={{ flex: 1 }}
          />
        </View>
      ) : null}

      <TrustRow />

      <Sheet
        visible={travelOpen}
        onClose={() => setTravelOpen(false)}
        title="Update travel readiness"
        subtitle="Update travel status."
        footer={
          <Button
            label="Save travel statuses"
            icon={BadgeCheck}
            loading={travelMutation.isPending}
            onPress={() => travelMutation.mutate()}
          />
        }>
        <View style={{ gap: spacing.lg }}>
          {travelError ? <InfoBanner tone="danger" message={travelError} /> : null}
          <StatusPicker icon={FileCheck2} label="Visa status" value={visa} options={visaOptions} onChange={setVisa} />
          <StatusPicker icon={Plane} label="Flight status" value={flight} options={flightOptions} onChange={setFlight} />
          <StatusPicker icon={Hotel} label="Hotel status" value={hotel} options={hotelOptions} onChange={setHotel} />
          <Input
            label="Update note (optional)"
            value={travelNote}
            onChangeText={setTravelNote}
            placeholder="e.g. Visa biometric appointment confirmed"
            multiline
          />
        </View>
      </Sheet>

      <Sheet
        visible={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit booking"
        subtitle="Cohort or season changes."
        footer={
          <Button
            label="Update booking"
            icon={BadgeCheck}
            loading={editMutation.isPending}
            onPress={() => editMutation.mutate()}
          />
        }>
        <View style={{ gap: spacing.md }}>
          {editError ? <InfoBanner tone="danger" message={editError} /> : null}
          <Input
            label="Travellers count"
            value={travellers}
            onChangeText={(v) => setTravellers(v.replace(/[^\d]/g, ''))}
            keyboardType="numeric"
          />
          <View style={{ gap: spacing.xs }}>
            <AppText variant="label">Season pricing</AppText>
            <View style={styles.chipWrap}>
              {seasonOptions.map((item) => (
                <Chip
                  key={item}
                  label={titleCase(item)}
                  selected={season === item}
                  onPress={() => setSeason(item)}
                />
              ))}
            </View>
          </View>
          <View style={{ gap: spacing.xs }}>
            <AppText variant="label">Trip type</AppText>
            <View style={styles.chipWrap}>
              {tripTypeOptions.map((item) => (
                <Chip
                  key={item.label}
                  label={item.label}
                  selected={tripType === item.value}
                  onPress={() => setTripType(item.value)}
                />
              ))}
            </View>
          </View>
          <View style={{ gap: spacing.xs }}>
            <AppText variant="label">Airline</AppText>
            {airlinesQuery.isLoading ? (
              <AppText variant="caption">Loading airlines…</AppText>
            ) : (
              <View style={styles.chipWrap}>
                {(airlinesQuery.data ?? []).map((airline) => (
                  <Chip
                    key={airline.id}
                    label={airline.name}
                    selected={airlineId === airline.id}
                    onPress={() => setAirlineId(airlineId === airline.id ? null : airline.id)}
                  />
                ))}
              </View>
            )}
          </View>
          <View style={{ gap: spacing.xs }}>
            <AppText variant="label">Hotel</AppText>
            {hotelsQuery.isLoading ? (
              <AppText variant="caption">Loading hotels…</AppText>
            ) : (
              <View style={styles.chipWrap}>
                {(hotelsQuery.data ?? []).map((hotel) => (
                  <Chip
                    key={hotel.id}
                    label={hotel.city ? `${hotel.name} · ${hotel.city}` : hotel.name}
                    selected={hotelId === hotel.id}
                    onPress={() => setHotelId(hotelId === hotel.id ? null : hotel.id)}
                  />
                ))}
              </View>
            )}
          </View>
          <DatePickerField
            label="Departure date"
            value={departureDate}
            onChange={setDepartureDate}
          />
          <DatePickerField
            label="Return date"
            value={returnDate}
            onChange={setReturnDate}
            minimumDate={departureDate ? new Date(`${departureDate}T00:00:00`) : undefined}
          />
          <Input
            label="Desk notes"
            value={bookingNotes}
            onChangeText={setBookingNotes}
            multiline
          />
        </View>
      </Sheet>

      <Sheet
        visible={reminderOpen}
        onClose={() => setReminderOpen(false)}
        title="Send balance reminder"
        subtitle="Send a reminder."
        footer={
          <Button
            label={`Send via ${reminderChannel === 'whatsapp' ? 'WhatsApp' : 'SMS'}`}
            icon={MessageCircle}
            loading={reminderMutation.isPending}
            onPress={() => reminderMutation.mutate()}
          />
        }>
        <View style={{ gap: spacing.md }}>
          <View style={styles.chipWrap}>
            <Chip
              label="WhatsApp"
              selected={reminderChannel === 'whatsapp'}
              onPress={() => setReminderChannel('whatsapp')}
            />
            <Chip
              label="SMS"
              selected={reminderChannel === 'sms'}
              onPress={() => setReminderChannel('sms')}
            />
          </View>
          <Input
            label="Custom message (optional)"
            value={reminderMessage}
            onChangeText={setReminderMessage}
            placeholder={`Leave blank to use standard balance reminder for ${formatNaira(booking.balance)}`}
            multiline
          />
        </View>
      </Sheet>

      <Sheet
        visible={refundOpen}
        onClose={() => setRefundOpen(false)}
        title="Issue refund"
        subtitle={`Max ${formatNaira(booking.amount_paid)}.`}
        footer={
          <Button
            label="Record refund"
            variant="danger"
            icon={RotateCcw}
            loading={refundMutation.isPending}
            onPress={() => refundMutation.mutate()}
          />
        }>
        <View style={{ gap: spacing.md }}>
          {refundError ? <InfoBanner tone="danger" message={refundError} /> : null}
          <Input
            label="Refund amount"
            required
            prefix="₦"
            keyboardType="numeric"
            value={refundAmount}
            onChangeText={(v) => setRefundAmount(v.replace(/[^\d.]/g, ''))}
          />
          <View style={{ gap: spacing.xs }}>
            <AppText variant="label">Channel</AppText>
            <View style={styles.chipWrap}>
              {refundMethods.map((m) => (
                <Chip
                  key={m}
                  label={titleCase(m)}
                  selected={refundMethod === m}
                  onPress={() => setRefundMethod(m)}
                />
              ))}
            </View>
          </View>
          <Input
            label="Settlement reference"
            value={refundRef}
            onChangeText={setRefundRef}
            placeholder="REF-2026-..."
          />
          <Input
            label="Reason"
            required
            value={refundReason}
            onChangeText={setRefundReason}
            placeholder="Reason for refund"
            multiline
          />
        </View>
      </Sheet>

      <Sheet
        visible={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title="Cancel booking"
        subtitle="Cancels and frees slots."
        footer={
          <Button
            label="Confirm cancellation"
            variant="danger"
            icon={XCircle}
            loading={cancelMutation.isPending}
            onPress={() => cancelMutation.mutate()}
          />
        }>
        <View style={{ gap: spacing.md }}>
          {cancelError ? <InfoBanner tone="danger" message={cancelError} /> : null}
          <InfoBanner
            tone="warning"
            icon={ShieldAlert}
            message={`Paid so far: ${formatNaira(booking.amount_paid)}. Refund amount below.`}
          />
          <Input
            label="Cancellation reason"
            required
            value={cancelReason}
            onChangeText={setCancelReason}
            placeholder="Client withdrew, visa declined, etc."
            multiline
          />
          {booking.amount_paid > 0 ? (
            <>
              <Input
                label="Refund amount (optional)"
                prefix="₦"
                keyboardType="numeric"
                value={cancelRefund}
                onChangeText={(v) => setCancelRefund(v.replace(/[^\d.]/g, ''))}
              />
              <View style={styles.chipWrap}>
                {refundMethods.map((m) => (
                  <Chip
                    key={m}
                    label={titleCase(m)}
                    selected={cancelMethod === m}
                    onPress={() => setCancelMethod(m)}
                  />
                ))}
              </View>
              <Input
                label="Refund reference"
                value={cancelRef}
                onChangeText={setCancelRef}
                placeholder="Optional settlement reference"
              />
            </>
          ) : null}
        </View>
      </Sheet>
    </Screen>
  );
}

function StatusPicker({
  icon: Icon,
  label,
  value,
  options,
  onChange,
}: {
  icon: typeof Plane;
  label: string;
  value: TravelStatus;
  options: TravelStatus[];
  onChange: (next: TravelStatus) => void;
}) {
  return (
    <View style={{ gap: spacing.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Icon size={15} color={colors.emerald} />
        <AppText variant="label">{label}</AppText>
      </View>
      <View style={styles.chipWrap}>
        {options.map((opt) => (
          <Chip
            key={opt}
            label={titleCase(opt)}
            selected={value === opt}
            onPress={() => onChange(opt)}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  clientHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  keyGrid: { gap: 0 },
  actionRow: { flexDirection: 'row', gap: spacing.sm },
  timelineWrap: { marginTop: spacing.md, gap: spacing.sm },
  timelineItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  attachmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 4,
  },
  reminderItem: {
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.sm,
    gap: 4,
  },
  reminderTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  dangerZone: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xl },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
