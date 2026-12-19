import React from 'react';
import { Text, View } from 'react-native';

import { Palette } from '@/constants/theme';

interface IconProps {
  size?: number;
  color?: string;
}

export function HomeIcon({ size = 22, color = Palette.iconDefault }: IconProps) {
  const stroke = Math.max(1.8, size * 0.09);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Roof */}
      <View
        style={{
          width: size * 0.58,
          height: size * 0.58,
          borderTopWidth: stroke,
          borderLeftWidth: stroke,
          borderColor: color,
          transform: [{ rotate: '45deg' }, { translateY: size * 0.14 }],
        }}
      />
      {/* Base */}
      <View
        style={{
          width: size * 0.62,
          height: size * 0.44,
          borderLeftWidth: stroke,
          borderRightWidth: stroke,
          borderBottomWidth: stroke,
          borderBottomLeftRadius: 3,
          borderBottomRightRadius: 3,
          borderColor: color,
          marginTop: -size * 0.18,
          alignItems: 'center',
          justifyContent: 'flex-end',
        }}
      >
        <View
          style={{
            width: size * 0.2,
            height: size * 0.24,
            borderTopWidth: stroke,
            borderLeftWidth: stroke,
            borderRightWidth: stroke,
            borderColor: color,
            borderTopLeftRadius: 2,
            borderTopRightRadius: 2,
          }}
        />
      </View>
    </View>
  );
}

export function DiscoverIcon({ size = 22, color = Palette.iconDefault }: IconProps) {
  const stroke = Math.max(1.8, size * 0.09);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: stroke,
        borderColor: color,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <View
        style={{
          width: size * 0.42,
          height: size * 0.16,
          backgroundColor: color,
          borderRadius: size * 0.08,
          transform: [{ rotate: '-45deg' }],
        }}
      />
    </View>
  );
}

export function PlusIcon({ size = 22, color = Palette.goldInk }: IconProps) {
  const thickness = Math.max(2, size * 0.11);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          position: 'absolute',
          width: size * 0.66,
          height: thickness,
          borderRadius: thickness / 2,
          backgroundColor: color,
        }}
      />
      <View
        style={{
          position: 'absolute',
          width: thickness,
          height: size * 0.66,
          borderRadius: thickness / 2,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

export function MyListIcon({ size = 22, color = Palette.iconDefault }: IconProps) {
  const barH = Math.max(2, size * 0.1);
  return (
    <View
      style={{
        width: size,
        height: size,
        justifyContent: 'center',
        gap: size * 0.16,
        paddingHorizontal: size * 0.06,
      }}
    >
      {[0.88, 0.68, 0.88].map((ratio, idx) => (
        <View key={idx} style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.12 }}>
          <View
            style={{
              width: barH + 1,
              height: barH + 1,
              borderRadius: (barH + 1) / 2,
              backgroundColor: color,
            }}
          />
          <View
            style={{
              flex: 1,
              maxWidth: size * 0.64 * ratio,
              height: barH,
              borderRadius: barH / 2,
              backgroundColor: color,
            }}
          />
        </View>
      ))}
    </View>
  );
}

export function WatchlistIcon({
  size = 22,
  color = Palette.iconDefault,
  filled = false,
}: IconProps & { filled?: boolean }) {
  const stroke = Math.max(1.8, size * 0.09);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: size * 0.58,
          height: size * 0.78,
          borderWidth: stroke,
          borderColor: color,
          backgroundColor: filled ? color : 'transparent',
          borderRadius: 3,
          borderBottomWidth: 0,
        }}
      />
      <View
        style={{
          width: 0,
          height: 0,
          marginTop: -size * 0.16,
          borderLeftWidth: size * 0.29,
          borderRightWidth: size * 0.29,
          borderBottomWidth: size * 0.18,
          borderLeftColor: 'transparent',
          borderRightColor: 'transparent',
          borderBottomColor: Palette.pillSurface,
        }}
      />
    </View>
  );
}

export function SearchIcon({ size = 20, color = Palette.iconDefault }: IconProps) {
  const stroke = Math.max(1.8, size * 0.095);
  const ring = size * 0.64;
  return (
    <View style={{ width: size, height: size, justifyContent: 'flex-start', alignItems: 'flex-start' }}>
      <View
        style={{
          width: ring,
          height: ring,
          borderRadius: ring / 2,
          borderWidth: stroke,
          borderColor: color,
          marginTop: size * 0.06,
          marginLeft: size * 0.06,
        }}
      />
      <View
        style={{
          position: 'absolute',
          right: size * 0.06,
          bottom: size * 0.12,
          width: size * 0.34,
          height: stroke,
          borderRadius: stroke / 2,
          backgroundColor: color,
          transform: [{ rotate: '45deg' }],
        }}
      />
    </View>
  );
}

export function CloseIcon({ size = 18, color = Palette.textSecondary }: IconProps) {
  const stroke = Math.max(1.8, size * 0.11);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          position: 'absolute',
          width: size * 0.78,
          height: stroke,
          borderRadius: stroke / 2,
          backgroundColor: color,
          transform: [{ rotate: '45deg' }],
        }}
      />
      <View
        style={{
          position: 'absolute',
          width: size * 0.78,
          height: stroke,
          borderRadius: stroke / 2,
          backgroundColor: color,
          transform: [{ rotate: '-45deg' }],
        }}
      />
    </View>
  );
}

export function BackArrowIcon({ size = 20, color = Palette.textPrimary }: IconProps) {
  const stroke = Math.max(2, size * 0.1);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: size * 0.45,
          height: size * 0.45,
          borderLeftWidth: stroke,
          borderBottomWidth: stroke,
          borderColor: color,
          transform: [{ rotate: '45deg' }, { translateX: size * 0.08 }],
        }}
      />
    </View>
  );
}

export function GlyphIcon({
  glyph,
  size = 15,
  color = Palette.textPrimary,
}: {
  glyph: string;
  size?: number;
  color?: string;
}) {
  return (
    <Text
      selectable={false}
      style={{
        fontSize: size,
        lineHeight: size + 3,
        color,
        fontWeight: '700',
        includeFontPadding: false,
      }}
    >
      {glyph}
    </Text>
  );
}
