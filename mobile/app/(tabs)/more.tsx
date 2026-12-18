import { useRouter } from 'expo-router';
import {
  BedDouble,
  Bell,
  ChevronRight,
  Compass,
  FileSearch,
  LogOut,
  Settings,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { StaffHeader, TrustRow } from '@/src/components/patterns';
import {
  AppText,
  Avatar,
  Badge,
  Button,
  Card,
  PageHeader,
  Screen,
  SectionHeader,
  type IconComponent,
} from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { roleLabel, staffCode } from '@/src/lib/format';
import { colors, radius, spacing, TAB_BAR_SPACE } from '@/src/theme';

export default function MoreScreen() {
  const { user, signOut, isManager, canViewAudit } = useAuth();
  const router = useRouter();

  return (
    <Screen bottomSpace={TAB_BAR_SPACE + spacing.xl}>
      <StaffHeader user={user} onProfile={() => router.push('/profile')} />

      <PageHeader
        title="Operations desk"
        eyebrow="Workspace"
        subtitle="Tools and staff."
      />

      <Card onPress={() => router.push('/profile')} style={styles.profileCard}>
        <Avatar name={user?.name ?? 'Staff'} size={52} />
        <View style={{ flex: 1, gap: 2 }}>
          <AppText variant="h3">{user?.name ?? 'Staff member'}</AppText>
          <AppText variant="caption">{user?.email}</AppText>
          <View style={styles.badgeRow}>
            <Badge
              label={`${roleLabel(user?.role ?? 'agent')} · ${staffCode(user?.id)}`}
              tone="emerald"
              size="sm"
            />
          </View>
        </View>
        <ChevronRight size={18} color={colors.muted} />
      </Card>

      <SectionHeader title="Agency operations" eyebrow="Tools" />
      <Card padded={false} style={styles.menuCard}>
        <MenuRow
          icon={Compass}
          title="Travel packages"
          subtitle="Rates & slots"
          onPress={() => router.push('/packages')}
        />
        <MenuRow
          icon={BedDouble}
          title="Hotels & airlines"
          subtitle="Hotels & airlines"
          onPress={() => router.push('/partners')}
        />
        <MenuRow
          icon={Bell}
          title="Balance reminders"
          subtitle="Follow-up queue"
          onPress={() => router.push('/reminders')}
        />
        <MenuRow
          icon={Users}
          title="Client directory"
          subtitle="Tags & balances"
          onPress={() => router.push('/clients')}
          last
        />
      </Card>

      <SectionHeader title="Governance & controls" eyebrow="Compliance" />
      <Card padded={false} style={styles.menuCard}>
        {isManager ? (
          <MenuRow
            icon={ShieldCheck}
            title="Staff directory"
            subtitle="Roles & access"
            onPress={() => router.push('/staff')}
          />
        ) : null}
        {canViewAudit ? (
          <MenuRow
            icon={FileSearch}
            title="Audit trail"
            subtitle="Deposit & tag log"
            onPress={() => router.push('/audit')}
          />
        ) : null}
        <MenuRow
          icon={Settings}
          title="Agency settings"
          subtitle={
            isManager
              ? 'Company & 30% floor'
              : 'Contacts & deposit floor'
          }
          onPress={() => router.push('/settings')}
        />
        <MenuRow
          icon={UserCheck}
          title="Profile & security"
          subtitle="Password & server"
          onPress={() => router.push('/profile')}
          last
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

function MenuRow({
  icon: Icon,
  title,
  subtitle,
  onPress,
  last,
}: {
  icon: IconComponent;
  title: string;
  subtitle: string;
  onPress: () => void;
  last?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.menuRow,
        !last && styles.menuRowBorder,
        pressed && { opacity: 0.78 },
      ]}>
      <View style={styles.menuIcon}>
        <Icon size={18} color={colors.emerald} strokeWidth={2.1} />
      </View>
      <View style={{ flex: 1 }}>
        <AppText variant="bodyStrong" style={{ fontSize: 14 }}>
          {title}
        </AppText>
        <AppText variant="caption" numberOfLines={1}>
          {subtitle}
        </AppText>
      </View>
      <ChevronRight size={17} color={colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  badgeRow: { flexDirection: 'row', marginTop: 4 },
  menuCard: { overflow: 'hidden' },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md + 2,
  },
  menuRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  menuIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.emeraldFaint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signOutWrap: { marginTop: spacing.xl },
});
