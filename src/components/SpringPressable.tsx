import React from 'react';
import {
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface SpringPressableProps extends Omit<PressableProps, 'style'> {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  pressScale?: number;
  pressOpacity?: number;
}

/**
 * UI-thread spring pressable for sleek tactile scale & opacity feedback
 * on icon buttons, glass pills, and chips without layout overhead.
 */
export function SpringPressable({
  children,
  style,
  pressScale = 0.93,
  pressOpacity = 0.82,
  onPressIn,
  onPressOut,
  disabled,
  ...rest
}: SpringPressableProps) {
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      onPressIn={(e) => {
        if (!disabled) {
          scale.value = withSpring(pressScale, {
            damping: 16,
            stiffness: 320,
            mass: 0.7,
          });
          opacity.value = withTiming(pressOpacity, { duration: 90 });
        }
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        scale.value = withSpring(1, {
          damping: 13,
          stiffness: 260,
          mass: 0.75,
        });
        opacity.value = withTiming(1, { duration: 140 });
        onPressOut?.(e);
      }}
      style={[animStyle, style]}
    >
      {children}
    </AnimatedPressable>
  );
}
