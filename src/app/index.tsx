import { useRootNavigationState, useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { GoldButton } from '@/components/GoldButton';
import { Palette } from '@/constants/theme';

export default function RootIndexScreen() {
  const router = useRouter();
  const rootNavigationState = useRootNavigationState();

  useEffect(() => {
    if (!rootNavigationState?.key) return;
    const timer = setTimeout(() => {
      router.replace('/home');
    }, 0);
    return () => clearTimeout(timer);
  }, [rootNavigationState?.key, router]);

  return (
    <View style={styles.container}>
      <View style={styles.brandRow}>
        <View style={styles.dot} />
        <Text selectable={false} style={styles.brand}>
          CinePulse
        </Text>
      </View>
      <ActivityIndicator size="small" color={Palette.goldLight} />
      <GoldButton label="Open Home" compact onPress={() => router.replace('/home')} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Palette.canvas,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Palette.goldLight,
  },
  brand: {
    color: Palette.textPrimary,
    fontSize: 22,
    fontWeight: '800',
  },
});
