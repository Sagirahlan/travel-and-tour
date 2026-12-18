import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { BadgeCheck, Building2, Mail, MapPin, MessageCircle, Percent, Phone } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { RefreshControl, View } from 'react-native';

import { InfoBanner, TrustRow } from '@/src/components/patterns';
import {
  Button,
  Card,
  ErrorView,
  Input,
  KeyValue,
  PageHeader,
  Screen,
  Skeleton,
} from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';
import { ApiError, api } from '@/src/lib/api';
import { radius, spacing } from '@/src/theme';

export default function SettingsScreen() {
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { isManager } = useAuth();

  const query = useQuery({
    queryKey: ['settings'],
    queryFn: api.settings.get,
  });

  const [form, setForm] = useState({
    company_name: '',
    company_address: '',
    company_phone: '',
    company_email: '',
    whatsapp_number: '',
    deposit_percent: '30',
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!query.data) return;
    setForm({
      company_name: query.data.company_name ?? '',
      company_address: query.data.company_address ?? '',
      company_phone: query.data.company_phone ?? '',
      company_email: query.data.company_email ?? '',
      whatsapp_number: query.data.whatsapp_number ?? '',
      deposit_percent: String(query.data.deposit_percent ?? 30),
    });
  }, [query.data]);

  const mutation = useMutation({
    mutationFn: () =>
      api.settings.update({
        company_name: form.company_name.trim(),
        company_address: form.company_address.trim(),
        company_phone: form.company_phone.trim(),
        company_email: form.company_email.trim(),
        whatsapp_number: form.whatsapp_number.trim(),
        deposit_percent: Math.max(10, Math.min(100, Number(form.deposit_percent) || 30)),
      }),
    onSuccess: async () => {
      setError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['settings'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
      toast.showToast('Agency settings saved.', 'success');
    },
    onError: (err) => {
      const apiErr = err as ApiError;
      setError(apiErr.firstError() ?? apiErr.message ?? 'Could not save settings.');
    },
  });

  const data = query.data;

  return (
    <Screen
      keyboard
      bottomSpace={spacing.xxxl}
      refreshControl={
        <RefreshControl
          refreshing={query.isRefetching}
          onRefresh={() => void query.refetch()}
          tintColor={colorsForRefresh}
          colors={[colorsForRefresh]}
        />
      }>
      <PageHeader
        title="Agency settings"
        eyebrow="Operations config"
        subtitle="Company and deposit floor."
        onBack={() => router.back()}
      />

      {query.isError ? (
        <ErrorView
          message={(query.error as Error)?.message ?? 'Unable to load settings.'}
          onRetry={() => void query.refetch()}
        />
      ) : query.isLoading || !data ? (
        <Skeleton height={260} radius={radius.lg} />
      ) : isManager ? (
        <Card style={{ gap: spacing.md }}>
          {error ? <InfoBanner tone="danger" message={error} /> : null}
          <Input
            label="Company name"
            required
            value={form.company_name}
            onChangeText={(v) => setForm((c) => ({ ...c, company_name: v }))}
            icon={Building2}
          />
          <Input
            label="Office address"
            value={form.company_address}
            onChangeText={(v) => setForm((c) => ({ ...c, company_address: v }))}
            icon={MapPin}
          />
          <Input
            label="Desk phone"
            value={form.company_phone}
            onChangeText={(v) => setForm((c) => ({ ...c, company_phone: v }))}
            icon={Phone}
          />
          <Input
            label="Desk email"
            value={form.company_email}
            onChangeText={(v) => setForm((c) => ({ ...c, company_email: v }))}
            icon={Mail}
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <Input
            label="WhatsApp number"
            value={form.whatsapp_number}
            onChangeText={(v) => setForm((c) => ({ ...c, whatsapp_number: v }))}
            icon={MessageCircle}
          />
          <Input
            label="Minimum deposit floor (%)"
            value={form.deposit_percent}
            onChangeText={(v) => setForm((c) => ({ ...c, deposit_percent: v.replace(/[^\d]/g, '') }))}
            icon={Percent}
            keyboardType="numeric"
            hint="Default is 30% to unlock official manifest tags."
          />
          <Button
            label="Save settings"
            icon={BadgeCheck}
            loading={mutation.isPending}
            onPress={() => mutation.mutate()}
          />
        </Card>
      ) : (
        <View style={{ gap: spacing.md }}>
          <InfoBanner
            tone="info"
            message="Settings are managed by a manager."
          />
          <Card style={{ gap: 0 }}>
            <KeyValue label="Company" value={data.company_name} icon={Building2} />
            <KeyValue label="Address" value={data.company_address} icon={MapPin} />
            <KeyValue label="Phone" value={data.company_phone} icon={Phone} />
            <KeyValue label="Email" value={data.company_email} icon={Mail} />
            <KeyValue label="WhatsApp" value={data.whatsapp_number} icon={MessageCircle} />
            <KeyValue
              label="Deposit floor"
              value={`${data.deposit_percent}% (${data.currency})`}
              icon={Percent}
              last
            />
          </Card>
        </View>
      )}

      <TrustRow />
    </Screen>
  );
}

const colorsForRefresh = '#0E6B5C';
