import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import {
  BadgeCheck,
  Edit3,
  Plus,
  ShieldAlert,
  UserPlus,
} from 'lucide-react-native';
import React, { useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';

import { InfoBanner, TrustRow } from '@/src/components/patterns';
import {
  AppText,
  Avatar,
  Badge,
  Button,
  Card,
  Chip,
  ErrorView,
  IconButton,
  Input,
  PageHeader,
  Screen,
  Sheet,
  Skeleton,
} from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';
import { ApiError, api } from '@/src/lib/api';
import { formatDateTime, roleLabel, staffCode } from '@/src/lib/format';
import { colors, radius, spacing } from '@/src/theme';
import type { StaffRole, User } from '@/src/types';

const roles: StaffRole[] = ['admin', 'manager', 'agent', 'accountant'];

export default function StaffScreen() {
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { isManager } = useAuth();

  const query = useQuery({
    queryKey: ['staff'],
    queryFn: api.staff.list,
    enabled: isManager,
  });

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [newForm, setNewForm] = useState({
    name: '',
    email: '',
    phone: '',
    role: 'agent' as StaffRole,
    password: '',
  });

  // Edit modal
  const [editing, setEditing] = useState<User | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    name: '',
    phone: '',
    role: 'agent' as StaffRole,
    is_active: true,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      api.staff.create({
        name: newForm.name.trim(),
        email: newForm.email.trim().toLowerCase(),
        phone: newForm.phone.trim() || null,
        role: newForm.role,
        password: newForm.password,
      }),
    onSuccess: async () => {
      setCreateOpen(false);
      setNewForm({ name: '', email: '', phone: '', role: 'agent', password: '' });
      await queryClient.invalidateQueries({ queryKey: ['staff'] });
      toast.showToast('Staff account created.', 'success');
    },
    onError: (err) => {
      const apiErr = err as ApiError;
      setCreateError(apiErr.firstError() ?? apiErr.message ?? 'Could not create staff.');
    },
  });

  const updateMutation = useMutation({
    mutationFn: () => {
      if (!editing) throw new Error('No staff selected');
      return api.staff.update(editing.id, {
        name: editForm.name.trim(),
        phone: editForm.phone.trim() || null,
        role: editForm.role,
        is_active: editForm.is_active,
      });
    },
    onSuccess: async () => {
      setEditing(null);
      await queryClient.invalidateQueries({ queryKey: ['staff'] });
      toast.showToast('Staff account updated.', 'success');
    },
    onError: (err) => {
      const apiErr = err as ApiError;
      setEditError(apiErr.firstError() ?? apiErr.message ?? 'Could not update staff.');
    },
  });

  const openEdit = (member: User) => {
    setEditing(member);
    setEditForm({
      name: member.name,
      phone: member.phone ?? '',
      role: member.role,
      is_active: member.is_active,
    });
    setEditError(null);
  };

  if (!isManager) {
    return (
      <Screen>
        <PageHeader title="Staff directory" eyebrow="Access control" onBack={() => router.back()} />
        <InfoBanner
          tone="warning"
          icon={ShieldAlert}
          title="Manager access required"
          message="Only agency managers can view, invite, or update staff accounts."
        />
      </Screen>
    );
  }

  const staff = query.data ?? [];

  return (
    <Screen
      bottomSpace={spacing.xxxl}
      refreshControl={
        <RefreshControl
          refreshing={query.isRefetching}
          onRefresh={() => void query.refetch()}
          tintColor={colors.emerald}
          colors={[colors.emerald]}
        />
      }>
      <PageHeader
        title="Staff directory"
        eyebrow="Team & roles"
        subtitle="Team accounts."
        onBack={() => router.back()}
        right={
          <IconButton
            icon={Plus}
            variant="dark"
            accessibilityLabel="Add staff"
            onPress={() => {
              setCreateError(null);
              setCreateOpen(true);
            }}
          />
        }
      />

      {query.isError ? (
        <ErrorView
          message={(query.error as Error)?.message ?? 'Could not load staff directory.'}
          onRetry={() => void query.refetch()}
        />
      ) : query.isLoading ? (
        <View style={{ gap: spacing.md }}>
          <Skeleton height={92} radius={radius.lg} />
          <Skeleton height={92} radius={radius.lg} />
        </View>
      ) : (
        <View style={{ gap: spacing.md }}>
          {staff.map((member) => (
            <Card key={member.id} onPress={() => openEdit(member)} style={{ gap: spacing.sm }}>
              <View style={styles.rowTop}>
                <Avatar name={member.name} size={46} />
                <View style={{ flex: 1 }}>
                  <View style={styles.nameRow}>
                    <AppText variant="bodyStrong" style={{ flex: 1 }} numberOfLines={1}>
                      {member.name}
                    </AppText>
                    <Badge
                      label={member.is_active ? 'Active' : 'Suspended'}
                      tone={member.is_active ? 'emerald' : 'coral'}
                      size="sm"
                    />
                  </View>
                  <AppText variant="caption" numberOfLines={1}>
                    {member.email}
                    {member.phone ? ` · ${member.phone}` : ''}
                  </AppText>
                </View>
                <Edit3 size={16} color={colors.muted} />
              </View>
              <View style={styles.metaRow}>
                <Badge
                  label={`${roleLabel(member.role)} · ${staffCode(member.id)}`}
                  tone="navy"
                  size="sm"
                />
                <AppText variant="caption">
                  {member.last_login_at
                    ? `Last login ${formatDateTime(member.last_login_at)}`
                    : 'Never signed in'}
                </AppText>
              </View>
            </Card>
          ))}

          <Button
            label="Invite staff member"
            icon={UserPlus}
            onPress={() => {
              setCreateError(null);
              setCreateOpen(true);
            }}
          />
        </View>
      )}

      <TrustRow />

      <Sheet
        visible={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add staff member"
        subtitle="Creates a login."
        footer={
          <Button
            label="Create account"
            icon={UserPlus}
            loading={createMutation.isPending}
            onPress={() => createMutation.mutate()}
          />
        }>
        <View style={{ gap: spacing.md }}>
          {createError ? <InfoBanner tone="danger" message={createError} /> : null}
          <Input
            label="Full name"
            required
            value={newForm.name}
            onChangeText={(v) => setNewForm((c) => ({ ...c, name: v }))}
          />
          <Input
            label="Work email"
            required
            keyboardType="email-address"
            autoCapitalize="none"
            value={newForm.email}
            onChangeText={(v) => setNewForm((c) => ({ ...c, email: v }))}
          />
          <Input
            label="Phone"
            value={newForm.phone}
            onChangeText={(v) => setNewForm((c) => ({ ...c, phone: v }))}
            placeholder="+234 803 000 0000"
          />
          <View style={{ gap: spacing.xs }}>
            <AppText variant="label">Role</AppText>
            <View style={styles.chipWrap}>
              {roles.map((r) => (
                <Chip
                  key={r}
                  label={roleLabel(r)}
                  selected={newForm.role === r}
                  onPress={() => setNewForm((c) => ({ ...c, role: r }))}
                />
              ))}
            </View>
          </View>
          <Input
            label="Temporary password"
            required
            secureTextEntry
            value={newForm.password}
            onChangeText={(v) => setNewForm((c) => ({ ...c, password: v }))}
          />
        </View>
      </Sheet>

      <Sheet
        visible={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Edit staff member"
        subtitle={editing ? `${editing.email} · ${staffCode(editing.id)}` : undefined}
        footer={
          <Button
            label="Save changes"
            icon={BadgeCheck}
            loading={updateMutation.isPending}
            onPress={() => updateMutation.mutate()}
          />
        }>
        <View style={{ gap: spacing.md }}>
          {editError ? <InfoBanner tone="danger" message={editError} /> : null}
          <Input
            label="Full name"
            required
            value={editForm.name}
            onChangeText={(v) => setEditForm((c) => ({ ...c, name: v }))}
          />
          <Input
            label="Phone"
            value={editForm.phone}
            onChangeText={(v) => setEditForm((c) => ({ ...c, phone: v }))}
          />
          <View style={{ gap: spacing.xs }}>
            <AppText variant="label">Role</AppText>
            <View style={styles.chipWrap}>
              {roles.map((r) => (
                <Chip
                  key={r}
                  label={roleLabel(r)}
                  selected={editForm.role === r}
                  onPress={() => setEditForm((c) => ({ ...c, role: r }))}
                />
              ))}
            </View>
          </View>
          <View style={{ gap: spacing.xs }}>
            <AppText variant="label">Account status</AppText>
            <View style={styles.chipWrap}>
              <Chip
                label="Active"
                selected={editForm.is_active}
                onPress={() => setEditForm((c) => ({ ...c, is_active: true }))}
              />
              <Chip
                label="Suspended"
                selected={!editForm.is_active}
                onPress={() => setEditForm((c) => ({ ...c, is_active: false }))}
              />
            </View>
          </View>
        </View>
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
