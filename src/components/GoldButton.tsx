import React from 'react';
import { Pressable, StyleSheet, Text, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { AppIcon, type AppIconName } from '@/components/Icons';
import { Palette } from '@/constants/theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface GoldButtonProps {
  label: string;
  onPress: () => void;
  icon?: AppIconName;
  variant?: 'glass' | 'danger' | 'accent';
  disabled?: boolean;
  compact?: boolean;
  style?: ViewStyle;
}

/**
 * Soft-touch frosted glassmorphism button with snappy UI-thread spring feedback
 * and subtle icon animation (pop on action, gentle nudge on danger).
 */
export function GoldButton({
  label,
  onPress,
  icon,
  variant = 'glass',
  disabled = false,
  compact = false,
  style,
}: GoldButtonProps) {
  const scale = useSharedValue(1);
  const pressOpacity = useSharedValue(1);
  const iconScale = useSharedValue(1);
  const iconTilt = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: pressOpacity.value,
  }));

  const iconAnimStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: iconScale.value },
      { rotate: `${iconTilt.value}deg` },
    ],
  }));

  const isDanger = variant === 'danger';
  const isAccent = variant === 'accent';
  const iconColor = isDanger
    ? '#FF7E7E'
    : isAccent
    ? Palette.goldInk
    : Palette.glassInk;

  const triggerReleaseMotion = () => {
    if (isDanger) {
      iconTilt.value = withSequence(
        withTiming(-12, { duration: 55, easing: Easing.out(Easing.quad) }),
        withTiming(10, { duration: 65, easing: Easing.out(Easing.quad) }),
        withTiming(-5, { duration: 55 }),
        withSpring(0, { damping: 14, stiffness: 280 })
      );
      iconScale.value = withSequence(
        withSpring(1.14, { damping: 12, stiffness: 320 }),
        withSpring(1, { damping: 14, stiffness: 240 })
      );
    } else {
      iconScale.value = withSequence(
        withSpring(1.24, { damping: 11, stiffness: 340 }),
        withSpring(1, { damping: 14, stiffness: 240 })
      );
    }
  };

  return (
    <AnimatedPressable
      onPress={() => {
        if (!disabled) {
          triggerReleaseMotion();
        }
        onPress();
      }}
      disabled={disabled}
      onPressIn={() => {
        scale.value = withSpring(0.945, {
          damping: 16,
          stiffness: 310,
          mass: 0.72,
        });
        pressOpacity.value = withTiming(0.84, { duration: 90 });
        iconScale.value = withTiming(0.9, { duration: 80 });
      }}
      onPressOut={() => {
        scale.value = withSequence(
          withSpring(1.02, { damping: 14, stiffness: 290, mass: 0.72 }),
          withSpring(1, { damping: 16, stiffness: 240 })
        );
        pressOpacity.value = withTiming(1, { duration: 150 });
        iconScale.value = withSpring(1, { damping: 14, stiffness: 250 });
      }}
      style={[
        styles.wrapper,
        isDanger && styles.wrapperDanger,
        isAccent && styles.wrapperAccent,
        compact && styles.wrapperCompact,
        disabled && styles.disabled,
        animatedStyle,
        style,
      ]}
    >
      {icon ? (
        <Animated.View style={iconAnimStyle}>
          <AppIcon name={icon} size={compact ? 15 : 17} color={iconColor} />
        </Animated.View>
      ) : null}
      <Text
        selectable={false}
        style={[
          styles.label,
          isDanger && styles.labelDanger,
          isAccent && styles.labelAccent,
          compact && styles.labelCompact,
        ]}
      >
        {label}
      </Text>
    </AnimatedPressable>
  );
}

export const GlassButton = GoldButton;

const styles = StyleSheet.create({
  wrapper: {
    flexDirection: 'row',
    gap: 7,
    backgroundColor: '#10131C',
    experimental_backgroundImage:
      'linear-gradient(145deg, #1B202E 0%, #0E1119 100%)',
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 11,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    elevation: 4,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.36,
    shadowRadius: 10,
  },
  wrapperDanger: {
    backgroundColor: '#231015',
    experimental_backgroundImage:
      'linear-gradient(145deg, #2E141B 0%, #190B0F 100%)',
    borderColor: 'rgba(255, 126, 126, 0.38)',
  },
  wrapperAccent: {
    backgroundColor: Palette.goldLight,
    experimental_backgroundImage:
      'linear-gradient(135deg, #F4DDB0 0%, #D0A358 100%)',
    borderColor: 'rgba(255, 240, 206, 0.65)',
  },
  wrapperCompact: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    minHeight: 34,
    minWidth: 54,
  },
  label: {
    color: Palette.glassInk,
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: 0.15,
    includeFontPadding: false,
  },
  labelDanger: {
    color: '#FF8585',
    fontWeight: '700',
  },
  labelAccent: {
    color: Palette.goldInk,
    fontWeight: '800',
  },
  labelCompact: {
    fontSize: 12,
  },
  disabled: {
    opacity: 0.45,
  },
});
