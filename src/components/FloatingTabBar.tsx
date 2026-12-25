import type { Tabs } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppIcon,
  DiscoverIcon,
  HomeIcon,
  PlusIcon,
  WatchlistIcon,
} from '@/components/Icons';
import { triggerHaptic } from '@/lib/haptics';
import { useCinePulse } from '@/context/CinePulseContext';

type FloatingTabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const TAB_SLOT_INDEX: Record<string, number> = {
  home: 0,
  discover: 1,
  friends: 3,
  watchlist: 4,
};

function TabIconButton({
  isActive,
  slotWidth,
  label,
  onPress,
  children,
}: {
  isActive: boolean;
  slotWidth: number;
  label: string;
  onPress: () => void;
  children: React.ReactNode;
}) {
  const scale = useSharedValue(1);
  const liftY = useSharedValue(isActive ? -1.5 : 0);
  const pressOpacity = useSharedValue(1);

  useEffect(() => {
    liftY.value = withSpring(isActive ? -1.5 : 0, { damping: 16, stiffness: 280 });
    if (isActive) {
      scale.value = withSequence(
        withSpring(1.14, { damping: 12, stiffness: 320 }),
        withSpring(1, { damping: 15, stiffness: 240 })
      );
    }
  }, [isActive, liftY, scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: liftY.value }, { scale: scale.value }],
    opacity: pressOpacity.value,
  }));

  return (
    <AnimatedPressable
      accessibilityRole="tab"
      accessibilityState={{ selected: isActive }}
      accessibilityLabel={label}
      onPress={() => {
        scale.value = withSequence(
          withSpring(1.14, { damping: 11, stiffness: 340 }),
          withSpring(1, { damping: 14, stiffness: 240 })
        );
        onPress();
      }}
      onPressIn={() => {
        scale.value = withSpring(0.86, { damping: 18, stiffness: 280 });
        pressOpacity.value = withTiming(0.76, { duration: 90 });
      }}
      onPressOut={() => {
        scale.value = withSpring(1, { damping: 14, stiffness: 240 });
        pressOpacity.value = withTiming(1, { duration: 140 });
      }}
      hitSlop={6}
      style={[styles.iconSlot, { width: slotWidth }, animatedStyle]}
    >
      {children}
    </AnimatedPressable>
  );
}

export function FloatingTabBar({ state, emitter, navigateToTab }: FloatingTabBarProps) {
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const { openSearch } = useCinePulse();

  const defaultPillWidth = Math.min(340, screenWidth - 44);
  const [pillWidth, setPillWidth] = useState(defaultPillWidth);

  const innerPadding = 6;
  const innerWidth = Math.max(200, pillWidth - innerPadding * 2);
  const slotWidth = innerWidth / 5;

  const currentRouteName = state.routes[state.index]?.name || 'home';
  const activeSlot = TAB_SLOT_INDEX[currentRouteName] ?? 0;

  const indicatorX = useSharedValue(activeSlot * slotWidth);
  const indicatorOpacity = useSharedValue(currentRouteName in TAB_SLOT_INDEX ? 1 : 0);
  const plusScale = useSharedValue(1);
  const plusRotation = useSharedValue(0);

  useEffect(() => {
    const slot = TAB_SLOT_INDEX[currentRouteName];
    if (slot !== undefined) {
      indicatorOpacity.value = withTiming(1, { duration: 180 });
      indicatorX.value = withSpring(slot * slotWidth, {
        damping: 20,
        stiffness: 235,
        mass: 0.78,
      });
    } else {
      indicatorOpacity.value = withTiming(0, { duration: 150 });
    }
  }, [currentRouteName, indicatorOpacity, indicatorX, slotWidth]);

  const indicatorAnimatedStyle = useAnimatedStyle(() => ({
    opacity: indicatorOpacity.value,
    transform: [{ translateX: indicatorX.value }],
  }));

  const plusAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: plusScale.value },
      { rotate: `${plusRotation.value}deg` },
    ],
  }));

  const navigateTab = (routeName: string) => {
    triggerHaptic('tap');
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

  const renderTabIcon = (name: 'home' | 'discover' | 'friends' | 'watchlist') => {
    const isActive = currentRouteName === name;
    const color = isActive ? '#FFFFFF' : 'rgba(232, 240, 246, 0.65)';

    return (
      <TabIconButton
        key={name}
        isActive={isActive}
        slotWidth={slotWidth}
        label={name}
        onPress={() => navigateTab(name)}
      >
        {name === 'home' && <HomeIcon size={22} color={color} filled={isActive} />}
        {name === 'discover' && <DiscoverIcon size={22} color={color} />}
        {name === 'friends' && <AppIcon name="people" size={22} color={color} />}
        {name === 'watchlist' && <WatchlistIcon size={22} color={color} filled={isActive} />}
      </TabIconButton>
    );
  };

  return (
    <View
      collapsable={false}
      pointerEvents="box-none"
      style={[styles.wrapper, { bottom: Math.max(insets.bottom, 10) + 6 }]}
    >
      <View
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w > 0 && Math.abs(w - pillWidth) > 1) {
            setPillWidth(w);
          }
        }}
        style={styles.pill}
      >
        {/* Sliding Liquid-Glass Active Oval Indicator */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.slidingIndicator,
            {
              left: innerPadding,
              width: slotWidth,
            },
            indicatorAnimatedStyle,
          ]}
        />

        {renderTabIcon('home')}
        {renderTabIcon('discover')}

        <View style={[styles.iconSlot, { width: slotWidth }]}>
          <AnimatedPressable
            accessibilityRole="button"
            accessibilityLabel="Quick search and log"
            onPress={() => {
              triggerHaptic('tap');
              plusScale.value = withSequence(
                withSpring(1.16, { damping: 10, stiffness: 360 }),
                withSpring(1, { damping: 14, stiffness: 240 })
              );
              plusRotation.value = withTiming(plusRotation.value + 360, {
                duration: 300,
                easing: Easing.out(Easing.cubic),
              });
              setTimeout(() => {
                openSearch();
              }, 110);
            }}
            onPressIn={() => {
              plusScale.value = withSpring(0.88, { damping: 18, stiffness: 280 });
            }}
            onPressOut={() => {
              plusScale.value = withSpring(1, { damping: 14, stiffness: 240 });
            }}
            hitSlop={6}
            style={[styles.plusButton, plusAnimatedStyle]}
          >
            <PlusIcon size={22} color="#FFFFFF" />
          </AnimatedPressable>
        </View>

        {renderTabIcon('friends')}
        {renderTabIcon('watchlist')}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 22,
    right: 22,
    alignItems: 'center',
    zIndex: 40,
    elevation: 24,
  },
  pill: {
    width: '100%',
    maxWidth: 340,
    height: 60,
    borderRadius: 30,
    paddingHorizontal: 6,
    backgroundColor: 'rgba(10, 14, 20, 0.94)',
    experimental_backgroundImage:
      'linear-gradient(155deg, rgba(22, 30, 40, 0.96) 0%, rgba(9, 12, 18, 0.98) 100%)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
    elevation: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.52,
    shadowRadius: 18,
  },
  slidingIndicator: {
    position: 'absolute',
    top: 5,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(240, 214, 163, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(240, 214, 163, 0.3)',
  },
  iconSlot: {
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  plusButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#1B2230',
    borderWidth: 1,
    borderColor: 'rgba(240, 214, 163, 0.38)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
