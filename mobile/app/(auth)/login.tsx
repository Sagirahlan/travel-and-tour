import { LockKeyhole, Mail } from 'lucide-react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText, Button, Input, Logo } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { ApiError, getApiBaseUrl } from '@/src/lib/api';
import { colors, radius, spacing } from '@/src/theme';

export default function LoginScreen() {
  const { signIn, signingIn } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSignIn = async () => {
    setError(null);
    if (!email.trim() || !password) {
      setError('Enter your email and password to continue.');
      return;
    }
    try {
      await signIn(email, password);
      router.replace('/');
    } catch (err) {
      const apiError = err as ApiError;
      setError(apiError.firstError() ?? apiError.message ?? 'Unable to sign in.');
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.content}>
            <View style={styles.logoWrap}>
              <Logo variant="dark" />
            </View>

            <View style={styles.heading}>
              <AppText variant="h2">Welcome back</AppText>
              <AppText variant="small" color={colors.muted}>
                Sign in to continue.
              </AppText>
            </View>

            <View style={styles.form}>
              <Input
                label="Email address"
                value={email}
                onChangeText={setEmail}
                placeholder="you@steadfasttech.test"
                icon={Mail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="emailAddress"
                returnKeyType="next"
              />

              <Input
                label="Password"
                value={password}
                onChangeText={setPassword}
                placeholder="Your password"
                icon={LockKeyhole}
                secureTextEntry
                autoComplete="password"
                textContentType="password"
                returnKeyType="go"
                onSubmitEditing={handleSignIn}
                error={error}
              />

              <Button
                label="Sign in"
                onPress={handleSignIn}
                loading={signingIn}
                size="lg"
              />
            </View>
          </View>

          <View style={styles.footer}>
            <View style={styles.serverDot} />
            <AppText variant="caption" color={colors.muted} numberOfLines={1}>
              {getApiBaseUrl().replace(/^https?:\/\//, '')}
            </AppText>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  safe: { flex: 1 },
  flex: { flex: 1 },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.xxl,
  },
  logoWrap: {
    alignSelf: 'center',
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
    borderWidth: 1,
    borderColor: colors.line,
  },
  heading: { gap: 4, alignItems: 'center' },
  form: { gap: spacing.md },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingBottom: spacing.lg,
  },
  serverDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.emerald,
  },
});
