import { Tabs, useRouter } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/build/layouts/Tabs';
import { BarChart3, LayoutDashboard, Plus, QrCode, Settings2, Users } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/src/components/ui';
import { colors, fonts, radius, shadows, spacing } from '@/src/theme';

const tabs = [
  { name: 'index', label: 'Home', icon: LayoutDashboard },
  { name: 'clients', label: 'Clients', icon: Users },
  { name: 'scan', label: 'Scan', icon: QrCode },
  { name: 'reports', label: 'Reports', icon: BarChart3 },
  { name: 'more', label: 'More', icon: Settings2 },
] as const;

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.canvas },
      }}
      tabBar={(props) => <SteadfastTabBar {...props} />}>
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="clients" options={{ title: 'Clients' }} />
      <Tabs.Screen name="scan" options={{ title: 'Scan' }} />
      <Tabs.Screen name="reports" options={{ title: 'Reports' }} />
      <Tabs.Screen name="more" options={{ title: 'More' }} />
    </Tabs>
  );
}

function SteadfastTabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const renderTab = (tab: (typeof tabs)[number]) => {
    const route = state.routes.find((item: { name: string }) => item.name === tab.name);
    if (!route) return null;
    const routeIndex = state.routes.findIndex((item: { name: string }) => item.name === tab.name);
    const focused = state.index === routeIndex;
    const Icon = tab.icon;

    return (
      <Pressable
        key={tab.name}
        accessibilityRole="button"
        accessibilityState={focused ? { selected: true } : {}}
        accessibilityLabel={tab.label}
        onPress={() => {
          const event = emitter.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) {
            navigateToTab(route.key);
          }
        }}
        style={({ pressed }) => [styles.tabItem, pressed && { opacity: 0.7 }]}>
        <Icon
          size={21}
          color={focused ? colors.gold : 'rgba(255,255,255,0.54)'}
          strokeWidth={focused ? 2.5 : 2}
        />
        <AppText
          style={[
            styles.tabLabel,
            { color: focused ? colors.white : 'rgba(255,255,255,0.5)' },
          ]}>
          {tab.label}
        </AppText>
      </Pressable>
    );
  };

  return (
    <View style={[styles.wrap, { bottom: Math.max(insets.bottom, 12) }]} pointerEvents="box-none">
      <View style={styles.bar}>
        {renderTab(tabs[0])}
        {renderTab(tabs[1])}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="New booking"
          onPress={() => router.push('/booking/new')}
          style={({ pressed }) => [styles.newButton, pressed && { opacity: 0.86 }]}>
          <Plus size={25} color={colors.navy} strokeWidth={2.8} />
        </Pressable>
        {renderTab(tabs[2])}
        {renderTab(tabs[3])}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
  },
  bar: {
    height: 68,
    borderRadius: radius.xl,
    backgroundColor: colors.navy,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    ...shadows.floating,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: spacing.sm,
  },
  tabLabel: {
    fontFamily: fonts.semibold,
    fontSize: 9,
    letterSpacing: 0.2,
  },
  newButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: spacing.xs,
    marginTop: -20,
    borderWidth: 4,
    borderColor: colors.canvas,
    ...shadows.card,
  },
});
