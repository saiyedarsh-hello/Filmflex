import React, { useCallback, useEffect, useRef } from 'react';
import {
  PanResponder,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';

import { Palette } from '@/constants/theme';
import { triggerHaptic } from '@/lib/haptics';
import { playActionPring } from '@/lib/sound';

interface RatingStarsProps {
  /** Stored on a 0..10 scale (1.0 .. 10.0), displayed as 0.5 .. 5.0 stars */
  value: number | null;
  onChange?: (val: number | null) => void;
  readOnly?: boolean;
  starSize?: number;
  showLabel?: boolean;
}

interface StarSlotProps {
  index: number;
  currentStars: number | null;
  starSize: number;
}

/**
 * Perfectly centered, solid-filled 3D champagne gold star slot.
 * Renders a recessed dark base bevel + layered bronze thickness, solid bright gold face,
 * and clipped upper specular glint with a crisp spring pop on activation.
 */
const StarSlot = React.memo(function StarSlot({
  index,
  currentStars,
  starSize,
}: StarSlotProps) {
  const fullVal = index;
  const halfVal = index - 0.5;
  const isFull = currentStars !== null && currentStars >= fullVal - 0.01;
  const isHalf = !isFull && currentStars !== null && currentStars >= halfVal - 0.01;
  const isLit = isFull || isHalf;

  const popScale = useSharedValue(1);
  const prevLitRef = useRef(isLit);

  useEffect(() => {
    if (isLit && !prevLitRef.current) {
      popScale.value = withSequence(
        withSpring(1.22, { damping: 10, stiffness: 360, mass: 0.65 }),
        withSpring(1, { damping: 13, stiffness: 260 })
      );
    } else if (!isLit && prevLitRef.current) {
      popScale.value = withSequence(
        withSpring(0.88, { damping: 14, stiffness: 300 }),
        withSpring(1, { damping: 15, stiffness: 250 })
      );
    }
    prevLitRef.current = isLit;
  }, [isLit, popScale]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: popScale.value }],
  }));

  const glyphSize = Math.round(starSize * 0.9);
  const glyphLineHeight = Math.round(starSize * 0.94);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.starSlot,
        { width: starSize, height: starSize },
        animStyle,
      ]}
    >
      {/* 3D Recessed Empty Star Base: subtle rim highlight + deep obsidian inner star */}
      <View
        style={[
          styles.glyphCenterWrap,
          { transform: [{ translateY: 0 }] },
        ]}
      >
        <Text
          selectable={false}
          allowFontScaling={false}
          style={[
            styles.starGlyph,
            {
              width: starSize,
              fontSize: glyphSize,
              lineHeight: glyphLineHeight,
              color: 'rgba(255, 255, 255, 0.16)',
            },
          ]}
        >
          {'\u2605'}
        </Text>
      </View>
      <View
        style={[
          styles.glyphCenterWrap,
          { transform: [{ translateY: -1.5 }] },
        ]}
      >
        <Text
          selectable={false}
          allowFontScaling={false}
          style={[
            styles.starGlyph,
            {
              width: starSize,
              fontSize: glyphSize,
              lineHeight: glyphLineHeight,
              color: '#171B26',
            },
          ]}
        >
          {'\u2605'}
        </Text>
      </View>

      {/* Solid 3D Metallic Champagne Gold Foreground (full or left-half clipped) */}
      {isLit ? (
        <View
          pointerEvents="none"
          style={[
            styles.fillClip,
            {
              width: isFull ? starSize : starSize / 2,
              height: starSize,
            },
          ]}
        >
          {/* Deep bottom shadow bevel */}
          <View
            style={[
              styles.fillInnerBox,
              { width: starSize, height: starSize, transform: [{ translateY: 0.8 }] },
            ]}
          >
            <Text
              selectable={false}
              allowFontScaling={false}
              style={[
                styles.starGlyph,
                {
                  width: starSize,
                  fontSize: glyphSize,
                  lineHeight: glyphLineHeight,
                  color: '#4F360D',
                },
              ]}
            >
              {'\u2605'}
            </Text>
          </View>

          {/* Mid bronze bevel edge */}
          <View
            style={[
              styles.fillInnerBox,
              { width: starSize, height: starSize, transform: [{ translateY: -0.4 }] },
            ]}
          >
            <Text
              selectable={false}
              allowFontScaling={false}
              style={[
                styles.starGlyph,
                {
                  width: starSize,
                  fontSize: glyphSize,
                  lineHeight: glyphLineHeight,
                  color: '#B88938',
                },
              ]}
            >
              {'\u2605'}
            </Text>
          </View>

          {/* Bright champagne gold core */}
          <View
            style={[
              styles.fillInnerBox,
              { width: starSize, height: starSize, transform: [{ translateY: -1.5 }] },
            ]}
          >
            <Text
              selectable={false}
              allowFontScaling={false}
              style={[
                styles.starGlyph,
                {
                  width: starSize,
                  fontSize: glyphSize,
                  lineHeight: glyphLineHeight,
                  color: Palette.goldLight,
                },
              ]}
            >
              {'\u2605'}
            </Text>
          </View>

          {/* Upper 44% glossy specular highlight glint */}
          <View
            style={[
              styles.topGlintClip,
              { width: starSize, height: Math.round(starSize * 0.44) },
            ]}
          >
            <View
              style={[
                styles.fillInnerBox,
                { width: starSize, height: starSize, transform: [{ translateY: -1.5 }] },
              ]}
            >
              <Text
                selectable={false}
                allowFontScaling={false}
                style={[
                  styles.starGlyph,
                  {
                    width: starSize,
                    fontSize: glyphSize,
                    lineHeight: glyphLineHeight,
                    color: 'rgba(255, 250, 232, 0.72)',
                  },
                ]}
              >
                {'\u2605'}
              </Text>
            </View>
          </View>
        </View>
      ) : null}
    </Animated.View>
  );
});

export function RatingStars({
  value,
  onChange,
  readOnly = false,
  starSize = 34,
  showLabel = true,
}: RatingStarsProps) {
  const currentStars = value !== null && value !== undefined ? value / 2 : null;
  const groupRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const groupWidthRef = useRef(starSize * 5 + 16);
  const groupLeftRef = useRef(0);
  const initialValueRef = useRef<number | null>(value);
  const lastEmittedRef = useRef<number | null>(value);

  const starsToTenScale = (stars: number) => Number((stars * 2).toFixed(1));

  const computeStarsFromX = useCallback(
    (relativeX: number): number => {
      const width = Math.max(groupWidthRef.current, starSize * 5);
      const ratio = Math.max(0.01, Math.min(1, relativeX / width));
      const stepped = Math.ceil(ratio * 10) / 2;
      return Math.max(0.5, Math.min(5, stepped));
    },
    [starSize]
  );

  const applyFromRelativeX = useCallback(
    (relativeX: number) => {
      if (readOnly || !onChange) return;
      const stars = computeStarsFromX(relativeX);
      const nextTen = starsToTenScale(stars);
      if (lastEmittedRef.current !== nextTen) {
        lastEmittedRef.current = nextTen;
        triggerHaptic('tick');
        onChange(nextTen);
      }
    },
    [computeStarsFromX, onChange, readOnly]
  );

  const measureAndApply = useCallback(
    (e: GestureResponderEvent, isGrant: boolean) => {
      const pageX = e.nativeEvent.pageX;
      const locationX = e.nativeEvent.locationX;

      if (isGrant) {
        initialValueRef.current = value;
        lastEmittedRef.current = value;
      }

      if (groupRef.current) {
        groupRef.current.measureInWindow((x: number, _y: number, w: number) => {
          if (w > 0) {
            groupLeftRef.current = x;
            groupWidthRef.current = w;
            applyFromRelativeX(pageX - x);
          } else {
            applyFromRelativeX(locationX);
          }
        });
      } else {
        applyFromRelativeX(locationX);
      }
    },
    [applyFromRelativeX, value]
  );

  const panResponder = React.useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !readOnly,
        onMoveShouldSetPanResponder: () => !readOnly,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => {
          measureAndApply(e, true);
        },
        onPanResponderMove: (e) => {
          const relX =
            groupLeftRef.current > 0
              ? e.nativeEvent.pageX - groupLeftRef.current
              : e.nativeEvent.locationX;
          applyFromRelativeX(relX);
        },
        onPanResponderRelease: (_e, gestureState) => {
          if (readOnly || !onChange) return;
          const isTap =
            Math.abs(gestureState.dx) < 6 && Math.abs(gestureState.dy) < 6;
          if (
            isTap &&
            initialValueRef.current !== null &&
            lastEmittedRef.current !== null &&
            Math.abs(initialValueRef.current - lastEmittedRef.current) < 0.05
          ) {
            onChange(null);
            lastEmittedRef.current = null;
            triggerHaptic('tap');
          } else if (lastEmittedRef.current !== null) {
            playActionPring();
          }
        },
      }),
    [applyFromRelativeX, measureAndApply, onChange, readOnly]
  );

  return (
    <View style={styles.row}>
      <View style={[styles.starsTrack, !showLabel && styles.starsTrackCentered]}>
        <View
          ref={groupRef}
          pointerEvents={readOnly ? 'none' : 'box-only'}
          onLayout={(e) => {
            groupWidthRef.current = e.nativeEvent.layout.width;
          }}
          {...(readOnly ? {} : panResponder.panHandlers)}
          style={[styles.starsGroup, !showLabel && styles.starsGroupCentered]}
        >
          {[1, 2, 3, 4, 5].map((starIndex) => (
            <StarSlot
              key={starIndex}
              index={starIndex}
              currentStars={currentStars}
              starSize={starSize}
            />
          ))}
        </View>
      </View>

      {showLabel && (
        <View style={[styles.badge, currentStars !== null && styles.badgeActive]}>
          <Text selectable={false} style={styles.badgeText}>
            {currentStars ? `${currentStars.toFixed(1)} / 5` : 'Tap or drag'}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  starsTrack: {
    flex: 1,
    borderRadius: 16,
    backgroundColor: '#090B11',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 14,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  starsTrackCentered: {
    borderRadius: 18,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  starsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    gap: 4,
  },
  starsGroupCentered: {
    maxWidth: 270,
  },
  starSlot: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyphCenterWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  starGlyph: {
    textAlign: 'center',
    includeFontPadding: false,
  },
  fillClip: {
    position: 'absolute',
    left: 0,
    top: 0,
    overflow: 'hidden',
  },
  fillInnerBox: {
    position: 'absolute',
    left: 0,
    top: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topGlintClip: {
    position: 'absolute',
    left: 0,
    top: 0,
    overflow: 'hidden',
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#0C0F16',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  badgeActive: {
    borderColor: 'rgba(240, 214, 163, 0.55)',
    backgroundColor: '#1E180D',
  },
  badgeText: {
    color: Palette.goldLight,
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
