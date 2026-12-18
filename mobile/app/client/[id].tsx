import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowUpRight,
  BadgeCheck,
  CalendarDays,
  CreditCard,
  Edit3,
  FileText,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Plane,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Alert, Linking, Platform, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import {
  BookingProgress,
  InfoBanner,
  PackageMini,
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
  Divider,
  EmptyState,
  ErrorView,
  IconButton,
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
  documentTypeLabel,
  fileSize,
  formatDate,
  formatNaira,
  methodLabel,
  percent,
  phoneHref,
  staffCode,
  tagQrPayload,
  titleCase,
  whatsappUrl,
} from '@/src/lib/format';
import { colors, radius, spacing } from '@/src/theme';
import type { Booking, ClientPayload, Document } from '@/src/types';

type DocType = 'passport' | 'photo' | 'other';

export default function ClientProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const clientId = Number(id);
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { isManager, hasRole } = useAuth();
  const canEdit = hasRole('manager', 'agent');

  const [selectedBookingId, setSelectedBookingId] = useState<number | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [docSheetOpen, setDocSheetOpen] = useState(false);
  const [docType, setDocType] = useState<DocType>('passport');
  const [uploading, setUploading] = useState(false);
  const [sendingReminder, setSendingReminder] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    name: '',
    phone: '',
    email: '',
    address: '',
    next_of_kin_name: '',
    next_of_kin_phone: '',
    next_of_kin_relationship: '',
    next_of_kin_address: '',
    notes: '',
  });

  const clientQuery = useQuery({
    queryKey: ['client', clientId],
    queryFn: () => api.clients.get(clientId),
    enabled: Number.isFinite(clientId),
  });

  const client = clientQuery.data;
  const bookings = client?.bookings ?? (client?.latest_booking ? [client.latest_booking] : []);

  useEffect(() => {
    if (!bookings.length) return;
    if (!selectedBookingId || !bookings.some((b) => b.id === selectedBookingId)) {
      setSelectedBookingId(bookings[0].id);
    }
  }, [bookings, selectedBookingId]);

  const activeBookingSummary =
    bookings.find((b) => b.id === selectedBookingId) ?? bookings[0] ?? null;

  const bookingDetailQuery = useQuery({
    queryKey: ['booking', activeBookingSummary?.id],
    queryFn: () => api.bookings.get(activeBookingSummary!.id),
    enabled: Boolean(activeBookingSummary?.id),
  });

  const activeBooking: Booking | null = bookingDetailQuery.data ?? activeBookingSummary;
  const payments = bookingDetailQuery.data?.payments ?? [];
  const documents = client?.documents ?? [];

  const openEdit = () => {
    if (!client) return;
    setEditForm({
      name: client.name,
      phone: client.phone,
      email: client.email ?? '',
      address: client.address ?? '',
      next_of_kin_name: client.next_of_kin.name,
      next_of_kin_phone: client.next_of_kin.phone,
      next_of_kin_relationship: client.next_of_kin.relationship ?? '',
      next_of_kin_address: client.next_of_kin.address ?? '',
      notes: client.notes ?? '',
    });
    setEditError(null);
    setEditOpen(true);
  };

  const updateClientMutation = useMutation({
    mutationFn: () => {
      const payload: Partial<ClientPayload> = {
        name: editForm.name.trim(),
        phone: editForm.phone.trim(),
        email: editForm.email.trim() || null,
        address: editForm.address.trim() || null,
        next_of_kin_name: editForm.next_of_kin_name.trim(),
        next_of_kin_phone: editForm.next_of_kin_phone.trim(),
        next_of_kin_relationship: editForm.next_of_kin_relationship.trim() || null,
        next_of_kin_address: editForm.next_of_kin_address.trim() || null,
        notes: editForm.notes.trim() || null,
      };
      return api.clients.update(clientId, payload);
    },
    onSuccess: async () => {
      setEditOpen(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['client', clientId] }),
        queryClient.invalidateQueries({ queryKey: ['clients'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
      toast.showToast('Client dossier updated.', 'success');
    },
    onError: (err) => {
      const apiErr = err as ApiError;
      setEditError(apiErr.firstError() ?? apiErr.message ?? 'Could not update client.');
    },
  });

  const deleteClientMutation = useMutation({
    mutationFn: () => api.clients.remove(clientId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['clients'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
      toast.showToast('Client removed from active directory.', 'info');
      router.replace('/clients');
    },
    onError: (err) => {
      const apiErr = err as ApiError;
      toast.showToast(apiErr.message ?? 'Could not delete client.', 'error');
    },
  });

  const deleteDocMutation = useMutation({
    mutationFn: (docId: number) => api.documents.remove(docId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['client', clientId] });
      toast.showToast('Document removed.', 'info');
    },
    onError: (err) => {
      toast.showToast((err as ApiError).message ?? 'Could not remove document.', 'error');
    },
  });

  const handleSendWhatsAppReminder = async () => {
    if (!client) return;
    if (!activeBooking) {
      const msg = `Hello ${client.name}, kindly contact the Steadfast Tech desk regarding your upcoming travel booking.`;
      await Linking.openURL(whatsappUrl(client.phone, msg));
      return;
    }

    setSendingReminder(true);
    try {
      const reminder = await api.bookings.createReminder(activeBooking.id, {
        channel: 'whatsapp',
      });
      await queryClient.invalidateQueries({ queryKey: ['reminders'] });
      await queryClient.invalidateQueries({ queryKey: ['booking', activeBooking.id] });
      toast.showToast('WhatsApp reminder logged.', 'success');
      await Linking.openURL(reminder.share_url);
    } catch (err) {
      const apiErr = err as ApiError;
      toast.showToast(apiErr.message ?? 'Could not queue reminder.', 'error');
    } finally {
      setSendingReminder(false);
    }
  };

  const handlePickAndUploadDocument = async () => {
    if (!client) return;
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        toast.showToast('Media library permission is required to upload KYC files.', 'error');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.85,
      });

      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      const fileName =
        asset.fileName ?? `${docType}-${Date.now()}.${asset.mimeType?.split('/')[1] ?? 'jpg'}`;

      setUploading(true);
      await api.documents.upload(
        client.id,
        {
          uri: asset.uri,
          name: fileName,
          mimeType: asset.mimeType ?? 'image/jpeg',
          file: (asset as any).file,
        },
        docType,
        activeBooking?.id,
      );
      setDocSheetOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['client', clientId] });
      if (activeBooking?.id) {
        await queryClient.invalidateQueries({ queryKey: ['booking', activeBooking.id] });
      }
      toast.showToast('KYC document uploaded.', 'success');
    } catch (err) {
      const apiErr = err as ApiError;
      toast.showToast(apiErr.firstError() ?? apiErr.message ?? 'Upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const confirmDeleteClient = () => {
    if (!client) return;
    if (Platform.OS === 'web') {
      if (window.confirm(`Remove ${client.name} from the client directory?`)) {
        deleteClientMutation.mutate();
      }
      return;
    }
    Alert.alert(
      'Delete client',
      `Remove ${client.name} from the directory? This action is audit logged.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => deleteClientMutation.mutate() },
      ],
    );
  };

  const refresh = () => {
    void clientQuery.refetch();
    if (activeBookingSummary?.id) void bookingDetailQuery.refetch();
  };

  if (clientQuery.isLoading) {
    return (
      <Screen>
        <PageHeader title="Client ledger" eyebrow="Dossier" onBack={() => router.back()} />
        <Skeleton height={140} radius={radius.lg} />
        <View style={{ height: spacing.md }} />
        <Skeleton height={180} radius={radius.lg} />
        <View style={{ height: spacing.md }} />
        <Skeleton height={200} radius={radius.lg} />
      </Screen>
    );
  }

  if (clientQuery.isError || !client) {
    return (
      <Screen>
        <PageHeader title="Client ledger" eyebrow="Dossier" onBack={() => router.back()} />
        <ErrorView
          message={(clientQuery.error as Error)?.message ?? 'Client record not found.'}
          onRetry={() => void clientQuery.refetch()}
        />
      </Screen>
    );
  }

  const canPayActive =
    Boolean(activeBooking) &&
    activeBooking!.balance > 0 &&
    !['cancelled', 'refunded'].includes(activeBooking!.status);

  return (
    <Screen
      bottomSpace={spacing.xxxl}
      refreshControl={
        <RefreshControl
          refreshing={clientQuery.isRefetching || bookingDetailQuery.isRefetching}
          onRefresh={refresh}
          tintColor={colors.emerald}
          colors={[colors.emerald]}
        />
      }>
      <PageHeader
        title={client.name}
        eyebrow="Client dossier & ledger"
        subtitle={`${client.id_type} ${client.id_number}`}
        onBack={() => router.back()}
        right={
          canEdit ? (
            <IconButton
              icon={Edit3}
              onPress={openEdit}
              accessibilityLabel="Edit client profile"
            />
          ) : null
        }
      />

      <Card style={{ gap: spacing.md }}>
        <View style={styles.dossierTop}>
          <Avatar name={client.name} size={56} />
          <View style={{ flex: 1, gap: 3 }}>
            <View style={styles.badgeWrap}>
              <Badge label={`${client.id_type} · ${client.id_number}`} tone="navy" mono size="sm" />
              {activeBooking ? <StatusBadge status={activeBooking.status} size="sm" /> : null}
            </View>
            <AppText variant="caption">
              {client.phone}
              {client.email ? ` · ${client.email}` : ''}
            </AppText>
            <AppText variant="caption">
              Desk agent:{' '}
              {activeBooking?.staff
                ? `${activeBooking.staff.name} (${staffCode(activeBooking.staff.id)})`
                : client.staff
                  ? `${client.staff.name} (${staffCode(client.staff.id)})`
                  : 'Unassigned'}
            </AppText>
          </View>
        </View>

        <View style={styles.quickActionRow}>
          <Button
            label="Call"
            size="sm"
            variant="secondary"
            icon={Phone}
            onPress={() => void Linking.openURL(phoneHref(client.phone))}
            style={{ flex: 1 }}
          />
          <Button
            label="WhatsApp"
            size="sm"
            variant="secondary"
            icon={MessageCircle}
            loading={sendingReminder}
            onPress={() => void handleSendWhatsAppReminder()}
            style={{ flex: 1.2 }}
          />
          {canPayActive ? (
            <Button
              label={activeBooking!.deposit_paid ? 'Add tranche' : 'Deposit'}
              size="sm"
              variant="gold"
              icon={Wallet}
              onPress={() => router.push(`/booking/${activeBooking!.id}/payment`)}
              style={{ flex: 1.2 }}
            />
          ) : null}
        </View>
      </Card>

      {bookings.length > 1 ? (
        <View style={{ marginTop: spacing.md }}>
          <SectionHeader title="Bookings on file" eyebrow={`${bookings.length} records`} />
          <View style={styles.bookingChipRow}>
            {bookings.map((b) => (
              <Chip
                key={b.id}
                label={`${b.package.code} · ${b.tag_number ?? b.reference}`}
                selected={b.id === activeBooking?.id}
                onPress={() => setSelectedBookingId(b.id)}
              />
            ))}
          </View>
        </View>
      ) : null}

      {activeBooking ? (
        <>
          <SectionHeader
            title="Manifest tag & settlement"
            eyebrow={activeBooking.reference}
            actionLabel="Full booking"
            onAction={() => router.push(`/booking/${activeBooking.id}`)}
          />

          <TagCard
            tagNumber={activeBooking.tag_number}
            qrPayload={activeBooking.tag_number ? tagQrPayload(activeBooking) : null}
            issuedAt={activeBooking.tag_issued_at}
            balance={activeBooking.balance}
            pending={!activeBooking.deposit_paid}
          />

          {!activeBooking.deposit_paid && activeBooking.status === 'awaiting_deposit' ? (
            <View style={{ marginTop: spacing.md }}>
              <InfoBanner
                tone="warning"
                title="Below 30% deposit floor"
                message={`Minimum ${formatNaira(activeBooking.minimum_deposit)} (${activeBooking.deposit_percent}%) is required before the manifest tag unlocks.`}
              />
            </View>
          ) : null}

          <Card style={{ marginTop: spacing.md, gap: spacing.md }}>
            <View style={styles.ledgerHeadRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
                <Wallet size={16} color={colors.emerald} />
                <AppText variant="h3">Installment ledger</AppText>
              </View>
              <Badge
                label={`${activeBooking.progress_percent ?? percent(activeBooking.amount_paid, activeBooking.total_amount)}% Cleared`}
                tone={activeBooking.balance <= 0 ? 'emerald' : 'gold'}
                dot
                size="sm"
              />
            </View>

            <View style={styles.splitTiles}>
              <View style={styles.costTile}>
                <AppText variant="eyebrow" style={{ fontSize: 9 }}>
                  Total package cost
                </AppText>
                <AppText variant="amountSmall" style={{ fontSize: 18 }}>
                  {formatNaira(activeBooking.total_amount)}
                </AppText>
                <AppText variant="caption" style={{ fontSize: 11 }}>
                  {activeBooking.travellers_count} Traveller{activeBooking.travellers_count === 1 ? '' : 's'} ({activeBooking.package.name})
                </AppText>
              </View>
              <View style={styles.settledTile}>
                <AppText variant="eyebrow" color="rgba(255,255,255,0.68)" style={{ fontSize: 9 }}>
                  Total settled
                </AppText>
                <AppText variant="amountSmall" color={colors.white} style={{ fontSize: 18 }}>
                  {formatNaira(activeBooking.amount_paid)}
                </AppText>
                <AppText variant="caption" color="rgba(255,255,255,0.75)" style={{ fontSize: 11 }}>
                  {payments.filter((p) => p.type !== 'refund').length} Tranche
                  {payments.filter((p) => p.type !== 'refund').length === 1 ? '' : 's'} Verified
                </AppText>
              </View>
            </View>

            <View style={styles.remainingBox}>
              <View style={{ flex: 1 }}>
                <AppText variant="eyebrow" style={{ fontSize: 9 }}>
                  Remaining balance
                </AppText>
                <AppText
                  variant="h2"
                  color={activeBooking.balance > 0 ? colors.coral : colors.emeraldDeep}>
                  {formatNaira(activeBooking.balance)}
                </AppText>
              </View>
              <StatusBadge status={activeBooking.status} size="sm" />
            </View>

            <View style={{ gap: 6 }}>
              <View style={styles.milestoneLabels}>
                <AppText variant="eyebrow" style={{ fontSize: 9 }}>
                  Deposit ({activeBooking.deposit_percent}%)
                </AppText>
                <AppText variant="eyebrow" style={{ fontSize: 9 }}>
                  Visa stage (50%)
                </AppText>
                <AppText variant="eyebrow" style={{ fontSize: 9 }}>
                  Final (100%)
                </AppText>
              </View>
              <ProgressBar
                value={activeBooking.progress_percent ?? percent(activeBooking.amount_paid, activeBooking.total_amount)}
                height={8}
                color={activeBooking.deposit_paid ? colors.emeraldDeep : colors.gold}
              />
              <View style={styles.milestoneNotes}>
                <AppText
                  variant="caption"
                  color={activeBooking.deposit_paid ? colors.emeraldDeep : colors.muted}
                  style={{ fontSize: 10, flex: 1 }}>
                  {activeBooking.deposit_paid
                    ? `✓ Tag Issued (${formatNaira(activeBooking.minimum_deposit, { compact: true })})`
                    : `Floor ${formatNaira(activeBooking.minimum_deposit, { compact: true })}`}
                </AppText>
                <AppText
                  variant="caption"
                  color={
                    ['submitted', 'approved'].includes(activeBooking.visa_status)
                      ? colors.emeraldDeep
                      : colors.muted
                  }
                  style={{ fontSize: 10, flex: 1, textAlign: 'center' }}>
                  Visa: {titleCase(activeBooking.visa_status)}
                </AppText>
                <AppText
                  variant="caption"
                  color={activeBooking.balance <= 0 ? colors.emeraldDeep : colors.muted}
                  style={{ fontSize: 10, flex: 1, textAlign: 'right' }}>
                  {formatNaira(activeBooking.total_amount, { compact: true })} Clear
                </AppText>
              </View>
            </View>

            <Divider />

            <View style={styles.flightMetaRow}>
              <View style={styles.metaPill}>
                <CalendarDays size={13} color={colors.emerald} />
                <AppText variant="caption">
                  {activeBooking.departure_date
                    ? `${formatDate(activeBooking.departure_date, 'short')}${activeBooking.return_date ? ` → ${formatDate(activeBooking.return_date, 'short')}` : ''}`
                    : 'Dates pending'}
                </AppText>
              </View>
              <View style={styles.metaPill}>
                <Plane size={13} color={colors.emerald} />
                <AppText variant="caption">Flight {titleCase(activeBooking.flight_status)}</AppText>
              </View>
            </View>

            <View style={{ gap: 0 }}>
              <TravelStatusRow
                type="visa"
                status={activeBooking.visa_status}
                onPress={() => router.push(`/booking/${activeBooking.id}`)}
              />
              <TravelStatusRow
                type="flight"
                status={activeBooking.flight_status}
                onPress={() => router.push(`/booking/${activeBooking.id}`)}
              />
              <TravelStatusRow
                type="hotel"
                status={activeBooking.hotel_status}
                onPress={() => router.push(`/booking/${activeBooking.id}`)}
              />
            </View>

            <View style={styles.bookingActions}>
              {canPayActive ? (
                <Button
                  label={
                    activeBooking.deposit_paid ? 'Record installment payment' : 'Collect initial deposit'
                  }
                  icon={Wallet}
                  onPress={() => router.push(`/booking/${activeBooking.id}/payment`)}
                  style={{ flex: 1.4 }}
                />
              ) : null}
              <Button
                label="Full booking"
                variant="secondary"
                iconRight={ArrowUpRight}
                onPress={() => router.push(`/booking/${activeBooking.id}`)}
                style={{ flex: 1 }}
              />
            </View>
          </Card>

          <SectionHeader
            title={`Payment tranches (${payments.length})`}
            eyebrow="Chronological ledger"
            actionLabel={canPayActive ? 'Post tranche' : undefined}
            onAction={
              canPayActive
                ? () => router.push(`/booking/${activeBooking.id}/payment`)
                : undefined
            }
          />
          {bookingDetailQuery.isLoading ? (
            <View style={{ gap: spacing.sm }}>
              <Skeleton height={86} radius={radius.lg} />
              <Skeleton height={86} radius={radius.lg} />
            </View>
          ) : payments.length === 0 ? (
            <Card>
              <EmptyState
                compact
                icon={CreditCard}
                title="No tranches recorded yet"
                message="Collect the deposit to issue the tag."
                actionLabel={canPayActive ? 'Collect deposit' : undefined}
                onAction={
                  canPayActive
                    ? () => router.push(`/booking/${activeBooking.id}/payment`)
                    : undefined
                }
              />
            </Card>
          ) : (
            <View style={{ gap: spacing.sm }}>
              {payments.map((payment, index) => {
                const trancheNumber = payments.length - index;
                const isDeposit = payment.type === 'deposit';
                const isRefund = payment.type === 'refund';
                return (
                  <Card
                    key={payment.id}
                    onPress={() =>
                      router.push(`/booking/${activeBooking.id}/receipt/${payment.id}`)
                    }
                    style={{ gap: spacing.xs }}>
                    <View style={styles.trancheTop}>
                      <View style={styles.trancheBadges}>
                        <Badge
                          label={
                            isRefund
                              ? `Refund #${trancheNumber}`
                              : isDeposit
                                ? `Tranche #${trancheNumber} (Deposit)`
                                : `Tranche #${trancheNumber}`
                          }
                          tone={isRefund ? 'coral' : isDeposit ? 'emerald' : 'navy'}
                          size="sm"
                        />
                        {payment.reference ? (
                          <AppText variant="caption" style={{ fontSize: 11 }}>
                            {payment.reference}
                          </AppText>
                        ) : null}
                      </View>
                      <Badge
                        label={
                          isDeposit && activeBooking.tag_number ? 'Tag Issued' : 'Verified'
                        }
                        tone={isDeposit && activeBooking.tag_number ? 'gold' : 'emerald'}
                        dot
                        size="sm"
                      />
                    </View>

                    <View style={styles.trancheAmountRow}>
                      <AppText
                        variant="h3"
                        color={isRefund ? colors.coral : colors.ink}>
                        {isRefund ? '−' : ''}
                        {formatNaira(payment.amount)}
                      </AppText>
                      <ArrowUpRight size={15} color={colors.muted} />
                    </View>

                    <View style={styles.trancheMetaRow}>
                      <AppText variant="caption">
                        Method: {methodLabel(payment.method)}
                      </AppText>
                      <AppText variant="caption">
                        Date: {formatDate(payment.paid_at, 'medium')}
                      </AppText>
                    </View>
                    <AppText variant="caption" style={{ fontSize: 11 }}>
                      {payment.staff
                        ? `Recorded by ${payment.staff.name} (${staffCode(payment.staff.id)})`
                        : 'Recorded at desk'}
                      {payment.receipt_number ? ` · ${payment.receipt_number}` : ''}
                    </AppText>
                  </Card>
                );
              })}
            </View>
          )}
        </>
      ) : (
        <View style={{ marginTop: spacing.lg }}>
          <EmptyState
            icon={Plane}
            title="No travel booking yet"
            message="Create a package booking for this client to calculate the 30% deposit floor."
            actionLabel={canEdit ? 'Create booking' : undefined}
            onAction={() => router.push('/booking/new')}
          />
        </View>
      )}

      <SectionHeader title="KYC & emergency contact" eyebrow="Identity record" />
      <Card style={{ gap: 0 }}>
        <KeyValue label="Full name" value={client.name} icon={UserCheck} />
        <KeyValue label="ID document" value={`${client.id_type} · ${client.id_number}`} icon={ShieldCheck} />
        <KeyValue label="Phone" value={client.phone} icon={Phone} />
        {client.email ? <KeyValue label="Email" value={client.email} icon={Mail} /> : null}
        {client.date_of_birth ? (
          <KeyValue label="Date of birth" value={formatDate(client.date_of_birth, 'long')} icon={CalendarDays} />
        ) : null}
        {client.address ? <KeyValue label="Address" value={client.address} icon={MapPin} /> : null}
        <KeyValue
          label="Next of kin"
          value={`${client.next_of_kin.name}${client.next_of_kin.relationship ? ` (${client.next_of_kin.relationship})` : ''}`}
          icon={Users}
        />
        <KeyValue label="Emergency phone" value={client.next_of_kin.phone} icon={Phone} last={!client.notes} />
        {client.notes ? <KeyValue label="Notes" value={client.notes} icon={FileText} last /> : null}
      </Card>

      <SectionHeader
        title="KYC documents"
        eyebrow={`${documents.length} file${documents.length === 1 ? '' : 's'}`}
        actionLabel={canEdit ? 'Upload' : undefined}
        onAction={canEdit ? () => setDocSheetOpen(true) : undefined}
      />
      <Card style={{ gap: spacing.sm }}>
        {documents.length === 0 ? (
          <AppText variant="small" color={colors.muted}>
            No passport scans or photos uploaded yet.
          </AppText>
        ) : (
          documents.map((doc) => (
            <DocumentItem
              key={doc.id}
              doc={doc}
              canDelete={canEdit}
              onOpen={() => void Linking.openURL(doc.download_url)}
              onDelete={() => deleteDocMutation.mutate(doc.id)}
            />
          ))
        )}
        {canEdit ? (
          <Button
            label="Upload passport or photo"
            variant="secondary"
            size="sm"
            icon={Upload}
            onPress={() => setDocSheetOpen(true)}
            style={{ marginTop: spacing.xs }}
          />
        ) : null}
      </Card>

      {bookings.length > 1 ? (
        <>
          <SectionHeader title="All bookings" eyebrow="History" />
          <View style={{ gap: spacing.sm }}>
            {bookings.map((b) => (
              <PackageMini
                key={b.id}
                booking={b}
                onPress={() => router.push(`/booking/${b.id}`)}
              />
            ))}
          </View>
        </>
      ) : null}

      {canEdit || isManager ? (
        <View style={styles.bottomActions}>
          {canEdit ? (
            <Button
              label="Book another package"
              variant="secondary"
              icon={Plus}
              onPress={() => router.push('/booking/new')}
            />
          ) : null}
          {isManager ? (
            <Button
              label="Delete client record"
              variant="danger"
              icon={Trash2}
              loading={deleteClientMutation.isPending}
              onPress={confirmDeleteClient}
            />
          ) : null}
        </View>
      ) : null}

      <TrustRow />

      <Sheet
        visible={editOpen}
        onClose={() => setEditOpen(false)}
        title="Update client dossier"
        subtitle="Audit logged."
        footer={
          <Button
            label="Save changes"
            icon={BadgeCheck}
            loading={updateClientMutation.isPending}
            onPress={() => updateClientMutation.mutate()}
          />
        }>
        <View style={{ gap: spacing.md }}>
          {editError ? <InfoBanner tone="danger" message={editError} /> : null}
          <Input
            label="Passport full name"
            required
            value={editForm.name}
            onChangeText={(v) => setEditForm((c) => ({ ...c, name: v }))}
          />
          <Input
            label="Phone"
            required
            value={editForm.phone}
            onChangeText={(v) => setEditForm((c) => ({ ...c, phone: v }))}
          />
          <Input
            label="Email"
            value={editForm.email}
            onChangeText={(v) => setEditForm((c) => ({ ...c, email: v }))}
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <Input
            label="Residential address"
            value={editForm.address}
            onChangeText={(v) => setEditForm((c) => ({ ...c, address: v }))}
          />
          <Divider />
          <Input
            label="Next of kin name"
            required
            value={editForm.next_of_kin_name}
            onChangeText={(v) => setEditForm((c) => ({ ...c, next_of_kin_name: v }))}
          />
          <Input
            label="Next of kin phone"
            required
            value={editForm.next_of_kin_phone}
            onChangeText={(v) => setEditForm((c) => ({ ...c, next_of_kin_phone: v }))}
          />
          <Input
            label="Relationship"
            value={editForm.next_of_kin_relationship}
            onChangeText={(v) => setEditForm((c) => ({ ...c, next_of_kin_relationship: v }))}
          />
          <Input
            label="Address"
            value={editForm.next_of_kin_address}
            onChangeText={(v) => setEditForm((c) => ({ ...c, next_of_kin_address: v }))}
            placeholder="Contact address"
            maxLength={255}
            multiline
          />
          <Input
            label="Notes"
            value={editForm.notes}
            onChangeText={(v) => setEditForm((c) => ({ ...c, notes: v }))}
            multiline
          />
        </View>
      </Sheet>

      <Sheet
        visible={docSheetOpen}
        onClose={() => setDocSheetOpen(false)}
        title="Upload KYC document"
        subtitle="Choose type and image."
        footer={
          <Button
            label={uploading ? 'Uploading…' : 'Choose image & upload'}
            icon={Upload}
            loading={uploading}
            onPress={() => void handlePickAndUploadDocument()}
          />
        }>
        <View style={{ gap: spacing.md }}>
          <AppText variant="label">Document category</AppText>
          <View style={styles.docTypeRow}>
            {(['passport', 'photo', 'other'] as DocType[]).map((type) => (
              <Chip
                key={type}
                label={documentTypeLabel(type)}
                selected={docType === type}
                onPress={() => setDocType(type)}
              />
            ))}
          </View>
          <InfoBanner
            tone="info"
            icon={ShieldAlert}
            message="Accepted formats: JPG, PNG up to 5 MB. Files are stored privately and served over signed URLs."
          />
        </View>
      </Sheet>
    </Screen>
  );
}

function DocumentItem({
  doc,
  canDelete,
  onOpen,
  onDelete,
}: {
  doc: Document;
  canDelete: boolean;
  onOpen: () => void;
  onDelete: () => void;
}) {
  return (
    <View style={styles.docRow}>
      <Pressable onPress={onOpen} style={styles.docMain}>
        <View style={styles.docIcon}>
          <FileText size={16} color={colors.emerald} />
        </View>
        <View style={{ flex: 1 }}>
          <AppText variant="bodyStrong" numberOfLines={1} style={{ fontSize: 13 }}>
            {doc.original_name}
          </AppText>
          <AppText variant="caption">
            {documentTypeLabel(doc.type)} · {fileSize(doc.size)} · {formatDate(doc.created_at, 'short')}
          </AppText>
        </View>
        <ArrowUpRight size={15} color={colors.muted} />
      </Pressable>
      {canDelete ? (
        <Pressable onPress={onDelete} hitSlop={8} style={styles.docDelete}>
          <Trash2 size={15} color={colors.coral} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  dossierTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  badgeWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, alignItems: 'center' },
  quickActionRow: { flexDirection: 'row', gap: spacing.sm },
  bookingChipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  bookingHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  flightMetaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  metaPill: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  bookingActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  lastRowNoBorder: { marginBottom: -1 },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  docMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  docIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.emeraldFaint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docDelete: { padding: spacing.xs },
  docTypeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  bottomActions: { gap: spacing.sm, marginTop: spacing.xl },
  ledgerHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  splitTiles: { flexDirection: 'row', gap: spacing.sm },
  costTile: {
    flex: 1,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.md,
    gap: 2,
  },
  settledTile: {
    flex: 1,
    borderRadius: radius.md,
    backgroundColor: colors.emeraldDeep,
    padding: spacing.md,
    gap: 2,
  },
  remainingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.md,
  },
  milestoneLabels: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.xs },
  milestoneNotes: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.xs },
  trancheTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  trancheBadges: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flex: 1 },
  trancheAmountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  trancheMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
});
