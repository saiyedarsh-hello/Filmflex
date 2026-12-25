import { Image } from 'expo-image';
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  BackHandler,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import Reanimated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { AppIcon } from '@/components/Icons';
import { Palette } from '@/constants/theme';
import { useCinePulse } from '@/context/CinePulseContext';
import { getMediaYear, resolveImageUrl } from '@/lib/media-utils';
import {
  findHoveredRadialAction,
  getRadialActionLayout,
  type RadialActionButton,
} from '@/lib/quick-actions-layout';

interface RadialBubbleProps {
  btn: RadialActionButton;
  isActive: boolean;
  onPress: () => void;
}

const ReanimatedPressable = Reanimated.createAnimatedComponent(Pressable);

function RadialBubble({ btn, isActive, onPress }: RadialBubbleProps) {
  const iconColor = isActive ? '#FFFFFF' : Palette.glassInk;
  const hoverScale = useSharedValue(isActive ? 1.18 : 1);

  useEffect(() => {
    hoverScale.value = withSpring(isActive ? 1.18 : 1, {
      damping: 13,
      stiffness: 320,
      mass: 0.65,
    });
  }, [hoverScale, isActive]);

  const bubbleScaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: hoverScale.value }],
  }));

  return (
    <ReanimatedPressable
      onPress={onPress}
      style={[
        styles.bubble,
        {
          left: btn.cx - 24,
          top: btn.cy - 24,
        },
        isActive && styles.bubbleHovered,
        bubbleScaleStyle,
      ]}
    >
      <AppIcon name={btn.icon} size={20} color={iconColor} />
    </ReanimatedPressable>
  );
}

/**
 * Pinterest-style radial quick-actions overlay rendered in-window (not native Modal)
 * so holding and dragging a finger directly onto any glass action button registers seamlessly.
 */
export function QuickActionsModal() {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const {
    quickActions,
    entriesById,
    executeQuickAction,
    closeQuickActions,
    subscribeQuickActionsPointer,
  } = useCinePulse();

  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.94)).current;

  useEffect(() => {
    return subscribeQuickActionsPointer(setPointer);
  }, [subscribeQuickActionsPointer]);

  useEffect(() => {
    if (!quickActions) {
      fadeAnim.setValue(0);
      scaleAnim.setValue(0.94);
      return;
    }

    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 110,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 120,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();

    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      closeQuickActions();
      return true;
    });
    return () => sub.remove();
  }, [quickActions, closeQuickActions, fadeAnim, scaleAnim]);

  if (!quickActions) return null;

  const { media, anchorX, anchorY, isHolding } = quickActions;
  const entry = entriesById[media.id];
  const isWatchlisted = entry?.status === 'watchlist';
  const isFavorite = Boolean(entry?.isFavorite);
  const isInList = Boolean(entry);
  const posterUrl = resolveImageUrl(media.poster_path, 'w185');
  const year = getMediaYear(media.release_date);

  const { hubX, hubY, buttons } = getRadialActionLayout({
    isInList,
    isWatchlisted,
    isFavorite,
    anchorX,
    anchorY,
    screenWidth,
    screenHeight,
  });

  const movedDist = pointer
    ? Math.hypot(pointer.x - anchorX, pointer.y - anchorY)
    : 0;
  const hovered =
    pointer && movedDist >= 18
      ? findHoveredRadialAction(buttons, pointer.x, pointer.y)
      : null;

  return (
    <Animated.View
      style={[styles.overlay, { opacity: fadeAnim }]}
      pointerEvents="auto"
    >
      <Pressable style={styles.scrim} onPress={closeQuickActions} />

      <Animated.View
        pointerEvents="box-none"
        style={[
          StyleSheet.absoluteFill,
          { transform: [{ scale: scaleAnim }] },
        ]}
      >
        {/* Center Anchor Hub Preview */}
        <View
          pointerEvents="none"
          style={[
            styles.hubBadge,
            {
              left: Math.max(16, Math.min(screenWidth - 216, hubX - 100)),
              top:
                anchorY < 245
                  ? Math.max(52, hubY - 104)
                  : Math.min(screenHeight - 116, hubY + 42),
            },
          ]}
        >
          {posterUrl ? (
            <Image
              source={{ uri: posterUrl }}
              style={styles.hubPoster}
              contentFit="cover"
              cachePolicy="memory-disk"
            />
          ) : null}
          <View style={styles.hubMeta}>
            <Text selectable={false} numberOfLines={1} style={styles.hubTitle}>
              {media.title}
            </Text>
            <Text selectable={false} numberOfLines={1} style={styles.hubHint}>
              {hovered
                ? hovered.label
                : isHolding
                ? 'Drag to an action'
                : `${media.media_type === 'tv' ? 'Series' : 'Film'}${year ? ` · ${year}` : ''}`}
            </Text>
          </View>
        </View>

        {/* Finger Anchor Dot while holding */}
        {isHolding && (
          <View
            pointerEvents="none"
            style={[
              styles.anchorRing,
              {
                left: (pointer?.x ?? anchorX) - 18,
                top: (pointer?.y ?? anchorY) - 18,
              },
            ]}
          />
        )}

        {/* Radial Glassmorphism Icon Bubbles (no labels) */}
        {buttons.map((btn) => (
          <RadialBubble
            key={btn.id}
            btn={btn}
            isActive={hovered?.id === btn.id}
            onPress={() => executeQuickAction(btn.id, media)}
          />
        ))}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 120,
    elevation: 40,
  },
  scrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(6, 8, 13, 0.78)',
  },
  hubBadge: {
    position: 'absolute',
    width: 200,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 8,
    borderRadius: 16,
    backgroundColor: 'rgba(22, 26, 36, 0.92)',
    experimental_backgroundImage: Palette.glassGradient,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.24)',
    elevation: 10,
  },
  hubPoster: {
    width: 34,
    height: 50,
    borderRadius: 8,
    backgroundColor: Palette.cardElevated,
  },
  hubMeta: {
    flex: 1,
    gap: 2,
  },
  hubTitle: {
    color: Palette.textPrimary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  hubHint: {
    color: Palette.glassInk,
    fontSize: 11,
    fontWeight: '700',
  },
  anchorRing: {
    position: 'absolute',
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.5)',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  bubble: {
    position: 'absolute',
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Palette.glassBg,
    experimental_backgroundImage: Palette.glassGradient,
    borderWidth: 1,
    borderColor: Palette.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 12,
  },
  bubbleHovered: {
    backgroundColor: 'rgba(255, 255, 255, 0.30)',
    borderColor: '#FFFFFF',
  },
});
