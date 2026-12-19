import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import React, { useEffect } from 'react';
import { View } from 'react-native';

import { LogSheetModal } from '@/components/LogSheetModal';
import { QuickActionsModal } from '@/components/QuickActionsModal';
import { SearchModal } from '@/components/SearchModal';
import { Palette } from '@/constants/theme';
import { CinePulseProvider } from '@/context/CinePulseContext';

const ObsidianTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: Palette.canvas,
    card: Palette.card,
    text: Palette.textPrimary,
    border: 'rgba(244, 246, 250, 0.09)',
    primary: Palette.goldLight,
  },
};

export default function RootLayout() {
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(Palette.canvas).catch(() => {});
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  return (
    <ThemeProvider value={ObsidianTheme}>
      <CinePulseProvider>
        <View style={{ flex: 1, backgroundColor: Palette.canvas }}>
          <StatusBar style="light" backgroundColor={Palette.canvas} />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: Palette.canvas },
            }}
          >
            <Stack.Screen name="index" />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="movie/[id]" />
            <Stack.Screen name="tv/[id]" />
            <Stack.Screen name="explore" />
          </Stack>
          <SearchModal />
          <LogSheetModal />
          <QuickActionsModal />
        </View>
      </CinePulseProvider>
    </ThemeProvider>
  );
}
