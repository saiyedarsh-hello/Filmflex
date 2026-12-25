import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import * as Updates from 'expo-updates';
import React, { useEffect, useRef } from 'react';
import { AppState, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AppAlert, AppAlertModal } from '@/components/AppAlertModal';
import { AppIntroOverlay } from '@/components/AppIntroOverlay';
import { AuthModal } from '@/components/AuthModal';
import { LogSheetModal } from '@/components/LogSheetModal';
import { NotificationBannerHost } from '@/components/NotificationBanner';
import { OfflineScreen } from '@/components/OfflineScreen';
import { ProfileSetupModal } from '@/components/ProfileSetupModal';
import { QuickActionsModal } from '@/components/QuickActionsModal';
import { RecommendModal } from '@/components/RecommendModal';
import { SearchModal } from '@/components/SearchModal';
import { Palette } from '@/constants/theme';
import { AuthProvider } from '@/context/AuthContext';
import { CinePulseProvider } from '@/context/CinePulseContext';
import { hydrateSoundPreference } from '@/lib/sound';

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
  const isCheckingUpdateRef = useRef(false);
  const promptedUpdateRef = useRef(false);
  const { isUpdatePending } = Updates.useUpdates();

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(Palette.canvas).catch(() => {});
    SplashScreen.hideAsync().catch(() => {});
    void hydrateSoundPreference();
  }, []);

  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled || !isUpdatePending || promptedUpdateRef.current) {
      return;
    }
    promptedUpdateRef.current = true;
    AppAlert.alert(
      'Update Ready',
      'A new FilmFlex update has been downloaded. Restart to apply it now.',
      [
        { text: 'Later', style: 'cancel' },
        {
          text: 'Restart Now',
          onPress: () => {
            Updates.reloadAsync().catch(() => {});
          },
        },
      ]
    );
  }, [isUpdatePending]);

  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled) return;

    const checkAndFetchOta = async () => {
      if (isCheckingUpdateRef.current) return;
      isCheckingUpdateRef.current = true;
      try {
        const result = await Updates.checkForUpdateAsync();
        if (result.isAvailable) {
          await Updates.fetchUpdateAsync();
        }
      } catch {
        // Silently ignore offline or rate-limited update checks
      } finally {
        isCheckingUpdateRef.current = false;
      }
    };

    checkAndFetchOta();

    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        checkAndFetchOta();
      }
    });

    return () => subscription.remove();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: Palette.canvas }}>
      <ThemeProvider value={ObsidianTheme}>
        <AuthProvider>
          <CinePulseProvider>
            <View style={{ flex: 1, backgroundColor: Palette.canvas }}>
              <StatusBar style="light" />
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
                <Stack.Screen name="profile" />
                <Stack.Screen name="friends" />
                <Stack.Screen name="user/[username]" />
                <Stack.Screen name="explore" />
              </Stack>
              <SearchModal />
              <LogSheetModal />
              <RecommendModal />
              <QuickActionsModal />
              <AuthModal />
              <ProfileSetupModal />
              <AppIntroOverlay />
              <OfflineScreen />
              <NotificationBannerHost />
              <AppAlertModal />
            </View>
          </CinePulseProvider>
        </AuthProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
