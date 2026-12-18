import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import {
  ArrowUpRight,
  Bell,
  CheckCircle2,
  MessageCircle,
  XCircle,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Linking, RefreshControl, StyleSheet, View } from 'react-native';

import { StatusBadge, TrustRow } from '@/src/components/patterns';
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
import { useToast } from '@/src/context/ToastContext';
import { ApiError, api } from '@/src/lib/api';
import { formatDateTime } from '@/src/lib/format';
import { colors, radius, spacing } from '@/src/theme';

type StatusFilter = '' | 'queued' | 'sent' | 'failed';
type ChannelFilter = '' | 'whatsapp' | 'sms';

const statusChips: { key: StatusFilter; label: string }[] = [
  { key: '', label: 'All' },
  { key: 'queued', label: 'Queued' },
  { key: 'sent', label: 'Sent' },
  { key: 'failed', label: 'Failed' },
];

const channelChips: { key: ChannelFilter; label: string }[] = [
  { key: '', label: 'Any channel' },
  { key: 'whatsapp', label: 'WhatsApp' },
  { key: 'sms', label: 'SMS' },
];

export default function RemindersScreen() {
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [status, setStatus] = useState<StatusFilter>('');
  const [channel, setChannel] = useState<ChannelFilter>('');

  const query = useInfiniteQuery({
    queryKey: ['reminders', status, channel],
    queryFn: ({ pageParam }) =>
      api.reminders.list({
        status: status || undefined,
        channel: channel || undefined,
        page: pageParam as number,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => {
      const meta = lastPage.meta;
      if (!meta) return undefined;
      return meta.current_page < meta.last_page ? meta.current_page + 1 : undefined;
    },
  });

  const reminders = useMemo(
    () => query.data?.pages.flatMap((page) => page.data) ?? [],
    [query.data],
  );

  const updateMutation = useMutation({
    mutationFn: ({ id, next }: { id: number; next: 'sent' | 'failed' }) =>
      api.reminders.update(id, next),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['reminders'] });
      toast.showToast('Reminder status updated.', 'success');
    },
    onError: (err) => {
      toast.showToast((err as ApiError).message ?? 'Update failed.', 'error');
    },
  });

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
        title="Balance reminders"
        eyebrow="Follow-up queue"
        subtitle="Payment reminders."
        onBack={() => router.back()}
      />

      <View style={styles.filterGroup}>
        <View style={styles.chipRow}>
          {statusChips.map((item) => (
            <Chip
              key={item.key || 'all-status'}
              label={item.label}
              selected={status === item.key}
              onPress={() => setStatus(item.key)}
            />
          ))}
        </View>
        <View style={styles.chipRow}>
          {channelChips.map((item) => (
            <Chip
              key={item.key || 'all-channel'}
              label={item.label}
              selected={channel === item.key}
              onPress={() => setChannel(item.key)}
            />
          ))}
        </View>
      </View>

      {query.isError ? (
        <ErrorView
          message={(query.error as Error)?.message ?? 'Could not load reminders.'}
          onRetry={() => void query.refetch()}
        />
      ) : query.isLoading ? (
        <View style={{ gap: spacing.md }}>
          <Skeleton height={120} radius={radius.lg} />
          <Skeleton height={120} radius={radius.lg} />
        </View>
      ) : reminders.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No reminders match"
          message="Queue a reminder from any client dossier or booking detail screen."
        />
      ) : (
        <View style={{ gap: spacing.md }}>
          {reminders.map((r) => (
            <Card key={r.id} style={{ gap: spacing.sm }}>
              <View style={styles.topRow}>
                <View style={{ flex: 1 }}>
                  <AppText variant="bodyStrong">{r.client.name}</AppText>
                  <AppText variant="caption">
                    {r.client.phone}
                    {r.booking?.tag_number
                      ? ` · ${r.booking.tag_number}`
                      : r.booking?.reference
                        ? ` · ${r.booking.reference}`
                        : ''}
                  </AppText>
                </View>
                <Badge label={r.channel.toUpperCase()} tone="navy" size="sm" />
                <StatusBadge status={r.status} size="sm" />
              </View>

              <AppText variant="small" color={colors.inkSoft}>
                {r.message}
              </AppText>

              <AppText variant="caption">
                {formatDateTime(r.sent_at ?? r.created_at)}
                {r.created_by ? ` · by ${r.created_by.name}` : ''}
              </AppText>

              <View style={styles.actionRow}>
                {r.share_url ? (
                  <Button
                    label="Open link"
                    size="sm"
                    variant="secondary"
                    icon={MessageCircle}
                    onPress={() => void Linking.openURL(r.share_url)}
                    style={{ flex: 1 }}
                  />
                ) : null}
                {r.status !== 'sent' ? (
                  <Button
                    label="Mark sent"
                    size="sm"
                    variant="primary"
                    icon={CheckCircle2}
                    loading={updateMutation.isPending}
                    onPress={() => updateMutation.mutate({ id: r.id, next: 'sent' })}
                    style={{ flex: 1 }}
                  />
                ) : null}
                {r.status === 'queued' ? (
                  <Button
                    label="Failed"
                    size="sm"
                    variant="danger"
                    icon={XCircle}
                    loading={updateMutation.isPending}
                    onPress={() => updateMutation.mutate({ id: r.id, next: 'failed' })}
                  />
                ) : null}
                <Button
                  label="Client"
                  size="sm"
                  variant="ghost"
                  iconRight={ArrowUpRight}
                  onPress={() => router.push(`/client/${r.client.id}`)}
                />
              </View>
            </Card>
          ))}

          {query.hasNextPage ? (
            <Button
              label={query.isFetchingNextPage ? 'Loading…' : 'Load more'}
              variant="secondary"
              loading={query.isFetchingNextPage}
              onPress={() => void query.fetchNextPage()}
            />
          ) : null}
        </View>
      )}

      <TrustRow />
    </Screen>
  );
}

const styles = StyleSheet.create({
  filterGroup: { gap: spacing.sm, marginBottom: spacing.lg },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
});
