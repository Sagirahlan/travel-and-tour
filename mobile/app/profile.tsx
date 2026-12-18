import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import {
  BadgeCheck,
  KeyRound,
  LogOut,
  Mail,
  Phone,
  Server,
  ShieldCheck,
} from 'lucide-react-native';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { InfoBanner, TrustRow } from '@/src/components/patterns';
import {
  AppText,
  Avatar,
  Badge,
  Button,
  Card,
  Input,
  KeyValue,
  PageHeader,
  Screen,
  SectionHeader,
} from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';
import { ApiError, api, configureApiBaseUrl, getApiBaseUrl } from '@/src/lib/api';
import { formatDateTime, roleLabel, staffCode } from '@/src/lib/format';
import { spacing } from '@/src/theme';

export default function ProfileScreen() {
  const router = useRouter();
  const toast = useToast();
  const { user, signOut } = useAuth();

  const [apiUrl, setApiUrl] = useState(getApiBaseUrl());
  const [savingUrl, setSavingUrl] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [pwError, setPwError] = useState<string | null>(null);

  const passwordMutation = useMutation({
    mutationFn: () => api.changePassword(currentPassword, password, confirmation),
    onSuccess: () => {
      setCurrentPassword('');
      setPassword('');
      setConfirmation('');
      setPwError(null);
      toast.showToast('Password updated.', 'success');
    },
    onError: (err) => {
      const apiErr = err as ApiError;
      setPwError(apiErr.firstError() ?? apiErr.message ?? 'Could not update password.');
    },
  });

  const handleSaveApiUrl = async () => {
    setSavingUrl(true);
    try {
      const saved = await configureApiBaseUrl(apiUrl);
      setApiUrl(saved);
      toast.showToast('API endpoint updated.', 'success');
    } finally {
      setSavingUrl(false);
    }
  };

  return (
    <Screen keyboard bottomSpace={spacing.xxxl}>
      <PageHeader
        title="Staff profile"
        eyebrow="Desk identity"
        subtitle="Account and server."
        onBack={() => router.back()}
      />

      <Card style={{ gap: spacing.md }}>
        <View style={styles.head}>
          <Avatar name={user?.name ?? 'Staff'} size={58} />
          <View style={{ flex: 1, gap: 4 }}>
            <AppText variant="h2">{user?.name ?? 'Staff member'}</AppText>
            <View style={styles.badgeRow}>
              <Badge
                label={`${roleLabel(user?.role ?? 'agent')} · ${staffCode(user?.id)}`}
                tone="emerald"
                icon={ShieldCheck}
                size="sm"
              />
            </View>
          </View>
        </View>
        <KeyValue label="Email" value={user?.email ?? '—'} icon={Mail} />
        <KeyValue label="Phone" value={user?.phone ?? 'Not set'} icon={Phone} />
        <KeyValue
          label="Last sign-in"
          value={user?.last_login_at ? formatDateTime(user.last_login_at) : 'Current session'}
          last
        />
      </Card>

      <SectionHeader title="Security" eyebrow="Password" />
      <Card style={{ gap: spacing.md }}>
        {pwError ? <InfoBanner tone="danger" message={pwError} /> : null}
        <Input
          label="Current password"
          required
          secureTextEntry
          value={currentPassword}
          onChangeText={setCurrentPassword}
          icon={KeyRound}
        />
        <Input
          label="New password"
          required
          secureTextEntry
          value={password}
          onChangeText={setPassword}
          icon={KeyRound}
        />
        <Input
          label="Confirm new password"
          required
          secureTextEntry
          value={confirmation}
          onChangeText={setConfirmation}
          icon={KeyRound}
        />
        <Button
          label="Update password"
          icon={BadgeCheck}
          loading={passwordMutation.isPending}
          onPress={() => {
            setPwError(null);
            if (!currentPassword || !password) {
              setPwError('Enter your current and new password.');
              return;
            }
            if (password !== confirmation) {
              setPwError('Password confirmation does not match.');
              return;
            }
            passwordMutation.mutate();
          }}
        />
      </Card>

      <SectionHeader title="API endpoint" eyebrow="Connection" />
      <Card style={{ gap: spacing.md }}>
        <Input
          label="Steadfast Tech server URL"
          value={apiUrl}
          onChangeText={setApiUrl}
          icon={Server}
          autoCapitalize="none"
          keyboardType="url"
        />
        <Button
          label="Save endpoint"
          variant="secondary"
          loading={savingUrl}
          onPress={() => void handleSaveApiUrl()}
        />
      </Card>

      <View style={styles.signOutWrap}>
        <Button
          label="Sign out"
          variant="danger"
          icon={LogOut}
          onPress={() => void signOut()}
        />
      </View>

      <TrustRow />
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  signOutWrap: { marginTop: spacing.xl },
});
