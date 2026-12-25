import { useRootNavigationState, useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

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
      <ActivityIndicator size="small" color={Palette.goldLight} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Palette.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
