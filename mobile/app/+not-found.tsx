import { Link, Stack } from 'expo-router';
import { Compass } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button } from '@/src/components/ui';
import { colors, spacing } from '@/src/theme';

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Not found', headerShown: false }} />
      <View style={styles.container}>
        <View style={styles.icon}>
          <Compass size={30} color={colors.emerald} />
        </View>
        <AppText variant="h2" align="center">
          This page took a detour
        </AppText>
        <AppText variant="small" align="center" color={colors.muted}>
          Screen not found.
        </AppText>
        <Link href="/" asChild>
          <Button label="Back to dashboard" style={{ marginTop: spacing.md }} />
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.xxl,
    backgroundColor: colors.canvas,
  },
  icon: {
    width: 64,
    height: 64,
    borderRadius: 22,
    backgroundColor: colors.emeraldFaint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
});
