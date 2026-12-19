import React from 'react';
import { Pressable, StyleSheet, Text, type ViewStyle } from 'react-native';

import { Palette } from '@/constants/theme';

interface GoldButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  compact?: boolean;
  style?: ViewStyle;
}

/**
 * Brushed champagne-gold CTA (#F0D6A3 -> #CFA35C with #121318 ink)
 * rendered with a smooth native linear gradient.
 */
export function GoldButton({
  label,
  onPress,
  disabled = false,
  compact = false,
  style,
}: GoldButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.wrapper,
        compact && styles.wrapperCompact,
        pressed && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
    >
      <Text selectable={false} style={[styles.label, compact && styles.labelCompact]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: Palette.goldMid,
    experimental_backgroundImage: Palette.goldGradient,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 11,
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 243, 214, 0.42)',
    elevation: 3,
    shadowColor: '#CFA35C',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.24,
    shadowRadius: 8,
  },
  wrapperCompact: {
    paddingHorizontal: 15,
    paddingVertical: 7,
    minHeight: 33,
    minWidth: 58,
  },
  label: {
    color: Palette.goldInk,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.15,
    includeFontPadding: false,
  },
  labelCompact: {
    fontSize: 12,
  },
  pressed: {
    opacity: 0.85,
  },
  disabled: {
    opacity: 0.48,
  },
});
