import { CameraView, useCameraPermissions } from 'expo-camera';
import { useFocusEffect, useRouter } from 'expo-router';
import { QrCode } from 'lucide-react-native';
import React, { useCallback, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Card, PageHeader, Screen } from '@/src/components/ui';
import { useToast } from '@/src/context/ToastContext';
import { api } from '@/src/lib/api';
import { colors, spacing } from '@/src/theme';

export default function ScanScreen() {
  const router = useRouter();
  const toast = useToast();
  const [permission, requestPermission] = useCameraPermissions();
  const [focused, setFocused] = useState(false);
  const busy = useRef(false);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  const handleBarcode = async ({ data }: { data: string }) => {
    if (busy.current) return;
    busy.current = true;
    try {
      const payload = data.trim();
      const parts = payload.split('|');

      // Identity QR: STEADFAST|CLIENT|... or STEADFAST|BOOKING|...
      if (
        parts[0] === 'STEADFAST' &&
        (parts[1] === 'CLIENT' || parts[1] === 'BOOKING')
      ) {
        const resolved = await api.qr.resolve(payload);
        router.push(
          resolved.type === 'client'
            ? `/client/${resolved.data.id}`
            : `/booking/${resolved.data.id}`,
        );
        return;
      }

      const tag = parts[0] === 'STEADFAST' ? (parts[1] ?? '').trim() : payload;
      if (!tag) {
        toast.showToast('This QR code is not a Steadfast Tech tag or client code.', 'error');
        return;
      }
      const response = await api.bookings.list({ search: tag });
      const booking =
        response.data.find((item) => item.tag_number === tag) ?? response.data[0];
      if (!booking) {
        toast.showToast(`No booking found for tag ${tag}.`, 'error');
        return;
      }
      router.push(`/booking/${booking.id}`);
    } catch (error) {
      toast.showToast(
        error instanceof Error ? error.message : 'Could not resolve this QR code.',
        'error',
      );
    } finally {
      setTimeout(() => {
        busy.current = false;
      }, 1500);
    }
  };

  return (
    <Screen>
      <PageHeader title="Scan QR" subtitle="Client or tag" />

      <Card padded={false} style={styles.cameraCard}>
        <View style={styles.cameraBox}>
          {permission?.granted ? (
            <CameraView
              style={StyleSheet.absoluteFill}
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={
                focused ? (event) => void handleBarcode(event) : undefined
              }
            />
          ) : (
            <View style={styles.fallback}>
              <QrCode size={40} color={colors.muted} />
              <AppText variant="body" style={styles.centerText}>
                Camera access is needed to scan QR codes.
              </AppText>
              <Button
                label="Grant camera access"
                onPress={() => void requestPermission()}
              />
            </View>
          )}
        </View>
      </Card>

      <AppText variant="caption" style={styles.centerText}>
        Point the camera at a client QR code or a manifest tag.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  cameraCard: { overflow: 'hidden' },
  cameraBox: { height: 380, backgroundColor: colors.navy },
  fallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xl,
  },
  centerText: { textAlign: 'center' },
});
