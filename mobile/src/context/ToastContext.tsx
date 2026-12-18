import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react-native';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/src/components/ui';
import { colors, fonts, radius, shadows, spacing } from '@/src/theme';

type ToastTone = 'success' | 'error' | 'info';

interface ToastContextValue {
  showToast: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const toneMeta = {
  success: { icon: CheckCircle2, color: colors.emerald, background: colors.emeraldSoft },
  error: { icon: AlertCircle, color: colors.coral, background: colors.coralSoft },
  info: { icon: Info, color: colors.blue, background: colors.blueSoft },
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<{ message: string; tone: ToastTone } | null>(null);
  const translateY = useRef(new Animated.Value(-90)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hide = useCallback(() => {
    Animated.timing(translateY, {
      toValue: -90,
      duration: 220,
      useNativeDriver: true,
    }).start(() => setToast(null));
  }, [translateY]);

  const showToast = useCallback(
    (message: string, tone: ToastTone = 'info') => {
      if (timer.current) clearTimeout(timer.current);
      setToast({ message, tone });
      Animated.spring(translateY, {
        toValue: 0,
        damping: 18,
        stiffness: 180,
        mass: 0.8,
        useNativeDriver: true,
      }).start();
      timer.current = setTimeout(hide, 3600);
    },
    [hide, translateY],
  );

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const meta = toast ? toneMeta[toast.tone] : toneMeta.info;
  const Icon = meta.icon;

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {toast ? (
        <Animated.View
          pointerEvents="box-none"
          style={[
            styles.wrapper,
            { top: insets.top + spacing.sm, transform: [{ translateY }] },
          ]}>
          <View style={[styles.toast, { backgroundColor: meta.background }]}>
            <Icon size={18} color={meta.color} strokeWidth={2.4} />
            <AppText style={styles.message} numberOfLines={3}>
              {toast.message}
            </AppText>
            <Pressable onPress={hide} hitSlop={10}>
              <X size={16} color={meta.color} strokeWidth={2.4} />
            </Pressable>
          </View>
        </Animated.View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider');
  return context;
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    zIndex: 999,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md + 2,
    borderWidth: 1,
    borderColor: 'rgba(16,33,47,0.06)',
    ...shadows.floating,
  },
  message: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 18,
    color: colors.ink,
  },
});
