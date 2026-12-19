import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Palette } from '@/constants/theme';

interface RatingStarsProps {
  /** Stored on a 0..10 scale (1.0 .. 10.0), displayed as 0.5 .. 5.0 stars */
  value: number | null;
  onChange?: (val: number | null) => void;
  readOnly?: boolean;
  starSize?: number;
  showLabel?: boolean;
}

export function RatingStars({
  value,
  onChange,
  readOnly = false,
  starSize = 34,
  showLabel = true,
}: RatingStarsProps) {
  const currentStars = value !== null && value !== undefined ? value / 2 : null;

  const handleSelect = (stars: number) => {
    if (readOnly || !onChange) return;
    const nextTenScale = Number((stars * 2).toFixed(1));
    if (value !== null && Math.abs(value - nextTenScale) < 0.05) {
      onChange(null);
      return;
    }
    onChange(nextTenScale);
  };

  return (
    <View style={styles.row}>
      <View style={styles.starsGroup}>
        {[1, 2, 3, 4, 5].map((starIndex) => {
          const halfVal = starIndex - 0.5;
          const fullVal = starIndex;
          const isFull = currentStars !== null && currentStars >= fullVal - 0.01;
          const isHalf = !isFull && currentStars !== null && currentStars >= halfVal - 0.01;
          const fontSize = Math.round(starSize * 0.88);

          return (
            <View
              key={starIndex}
              style={[styles.starSlot, { width: starSize, height: starSize + 6 }]}
            >
              <Text
                selectable={false}
                style={[
                  styles.starGlyph,
                  {
                    width: starSize,
                    fontSize,
                    lineHeight: starSize + 4,
                    color: '#2E3546',
                  },
                ]}
              >
                ★
              </Text>

              {(isFull || isHalf) && (
                <View
                  pointerEvents="none"
                  style={[
                    styles.fillClip,
                    { width: isFull ? starSize : starSize / 2, height: starSize + 6 },
                  ]}
                >
                  <Text
                    selectable={false}
                    style={[
                      styles.starGlyph,
                      {
                        width: starSize,
                        fontSize,
                        lineHeight: starSize + 4,
                        color: Palette.goldLight,
                      },
                    ]}
                  >
                    ★
                  </Text>
                </View>
              )}

              {!readOnly && (
                <>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Rate ${halfVal} stars`}
                    onPress={() => handleSelect(halfVal)}
                    style={styles.leftHitbox}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Rate ${fullVal} stars`}
                    onPress={() => handleSelect(fullVal)}
                    style={styles.rightHitbox}
                  />
                </>
              )}
            </View>
          );
        })}
      </View>

      {showLabel && (
        <View style={styles.badge}>
          <Text selectable={false} style={styles.badgeText}>
            {currentStars ? `${currentStars.toFixed(1)} / 5` : 'Tap stars'}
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
    flexWrap: 'wrap',
  },
  starsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  starSlot: {
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'flex-start',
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
    justifyContent: 'center',
  },
  leftHitbox: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: '50%',
  },
  rightHitbox: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: '50%',
  },
  badge: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(244, 246, 250, 0.06)',
    borderWidth: 1,
    borderColor: Palette.borderStrong,
  },
  badgeText: {
    color: Palette.goldLight,
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
