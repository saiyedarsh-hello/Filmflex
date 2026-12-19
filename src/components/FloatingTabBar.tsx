import type { Tabs } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  DiscoverIcon,
  HomeIcon,
  MyListIcon,
  PlusIcon,
  WatchlistIcon,
} from '@/components/Icons';
import { Palette } from '@/constants/theme';
import { useCinePulse } from '@/context/CinePulseContext';

type FloatingTabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

export function FloatingTabBar({ state, emitter, navigateToTab }: FloatingTabBarProps) {
  const insets = useSafeAreaInsets();
  const { openSearch } = useCinePulse();

  const currentRouteName = state.routes[state.index]?.name;

  const navigateTab = (routeName: string) => {
    const routeIndex = state.routes.findIndex((r) => r.name === routeName);
    if (routeIndex === -1) return;
    const route = state.routes[routeIndex];
    const isFocused = state.index === routeIndex;

    const event = emitter.emit({
      type: 'tabPress',
      target: route.key,
      canPreventDefault: true,
    });

    if (!isFocused && !event.defaultPrevented) {
      navigateToTab(route.key);
    }
  };

  const renderTabIcon = (name: 'home' | 'discover' | 'my-list' | 'watchlist') => {
    const isActive = currentRouteName === name;
    const color = isActive ? Palette.goldLight : Palette.iconDefault;

    return (
      <Pressable
        key={name}
        accessibilityRole="tab"
        accessibilityState={{ selected: isActive }}
        accessibilityLabel={name}
        onPress={() => navigateTab(name)}
        hitSlop={8}
        style={({ pressed }) => [
          styles.iconButton,
          isActive && styles.iconButtonActive,
          pressed && styles.pressed,
        ]}
      >
        {name === 'home' && <HomeIcon size={21} color={color} />}
        {name === 'discover' && <DiscoverIcon size={21} color={color} />}
        {name === 'my-list' && <MyListIcon size={21} color={color} />}
        {name === 'watchlist' && <WatchlistIcon size={21} color={color} filled={isActive} />}
        {isActive && <View style={styles.activeDot} />}
      </Pressable>
    );
  };

  return (
    <View
      collapsable={false}
      pointerEvents="box-none"
      style={[styles.wrapper, { bottom: Math.max(insets.bottom, 12) + 6 }]}
    >
      <View style={styles.pill}>
        {renderTabIcon('home')}
        {renderTabIcon('discover')}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Quick search and log"
          onPress={openSearch}
          hitSlop={6}
          style={({ pressed }) => [styles.plusButton, pressed && styles.plusPressed]}
        >
          <PlusIcon size={22} color={Palette.goldInk} />
        </Pressable>

        {renderTabIcon('my-list')}
        {renderTabIcon('watchlist')}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 20,
    right: 20,
    alignItems: 'center',
    zIndex: 40,
    elevation: 24,
  },
  pill: {
    width: '100%',
    maxWidth: 360,
    height: 62,
    borderRadius: 31,
    backgroundColor: 'rgba(20, 23, 32, 0.95)',
    borderWidth: 1,
    borderColor: 'rgba(244, 246, 250, 0.14)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 10,
    elevation: 14,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 16,
  },
  iconButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconButtonActive: {
    backgroundColor: '#212636',
  },
  activeDot: {
    position: 'absolute',
    bottom: 5,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: Palette.goldLight,
  },
  plusButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: Palette.goldMid,
    experimental_backgroundImage: Palette.goldGradient,
    borderWidth: 1,
    borderColor: 'rgba(255, 243, 214, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
  },
  plusPressed: {
    opacity: 0.85,
  },
  pressed: {
    opacity: 0.72,
  },
});
