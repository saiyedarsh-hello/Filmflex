import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Palette } from '@/constants/theme';

/**
 * Playful hand-crafted cinema-buddies doodle for empty Friends state
 * (two illustrated circular buddies linked by a dashed projection arc + sparkles).
 */
export function FriendsDoodleIcon() {
  return (
    <View style={styles.container}>
      {/* Floating doodle sparkles */}
      <Text selectable={false} style={[styles.sparkle, styles.sparkleLeft]}>
        ✦
      </Text>
      <Text selectable={false} style={[styles.sparkle, styles.sparkleTop]}>
        ✧
      </Text>
      <Text selectable={false} style={[styles.sparkle, styles.sparkleRight]}>
        ✦
      </Text>

      {/* Dashed connection arc between the two buddies */}
      <View style={styles.connectArc}>
        <View style={styles.arcDot} />
        <View style={styles.arcDot} />
        <View style={styles.arcDot} />
        <View style={styles.arcDot} />
        <View style={styles.arcDot} />
      </View>

      {/* Dual buddy circles */}
      <View style={styles.buddiesRow}>
        {/* Left buddy (Peach + Cinema 3D glasses doodle) */}
        <View style={[styles.buddyCircle, styles.buddyLeft]}>
          <View style={styles.glassesRow}>
            <View style={[styles.lens, styles.lensCyan]} />
            <View style={styles.bridge} />
            <View style={[styles.lens, styles.lensCoral]} />
          </View>
          <View style={styles.smile} />
        </View>

        {/* Center mini ticket / heart badge overlapping */}
        <View style={styles.centerBadge}>
          <Text selectable={false} style={styles.centerBadgeText}>
            +
          </Text>
        </View>

        {/* Right buddy (Lavender + cozy wink face doodle) */}
        <View style={[styles.buddyCircle, styles.buddyRight]}>
          <View style={styles.eyesRow}>
            <View style={styles.eyeDot} />
            <View style={styles.winkEye} />
          </View>
          <View style={styles.smile} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 176,
    height: 112,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 6,
  },
  sparkle: {
    position: 'absolute',
    color: Palette.goldLight,
    fontWeight: '700',
  },
  sparkleLeft: {
    top: 12,
    left: 16,
    fontSize: 15,
    opacity: 0.78,
  },
  sparkleTop: {
    top: 2,
    alignSelf: 'center',
    fontSize: 12,
    color: Palette.blue,
    opacity: 0.85,
  },
  sparkleRight: {
    top: 14,
    right: 16,
    fontSize: 14,
    color: Palette.coral,
    opacity: 0.8,
  },
  connectArc: {
    position: 'absolute',
    top: 22,
    width: 78,
    height: 22,
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 6,
  },
  arcDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(240, 214, 163, 0.5)',
  },
  buddiesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buddyCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderWidth: 2,
    borderColor: Palette.canvas,
  },
  buddyLeft: {
    backgroundColor: '#F6D5D5',
    transform: [{ rotate: '-6deg' }, { translateX: 6 }],
  },
  buddyRight: {
    backgroundColor: '#CBB8F5',
    transform: [{ rotate: '6deg' }, { translateX: -6 }],
  },
  centerBadge: {
    zIndex: 4,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: Palette.cardElevated,
    borderWidth: 2,
    borderColor: Palette.goldLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerBadgeText: {
    color: Palette.goldLight,
    fontSize: 15,
    fontWeight: '900',
    lineHeight: 17,
  },
  glassesRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  lens: {
    width: 16,
    height: 11,
    borderRadius: 3,
    borderWidth: 1.5,
    borderColor: '#161820',
  },
  lensCyan: {
    backgroundColor: 'rgba(90, 200, 235, 0.65)',
  },
  lensCoral: {
    backgroundColor: 'rgba(235, 100, 110, 0.65)',
  },
  bridge: {
    width: 4,
    height: 2,
    backgroundColor: '#161820',
  },
  eyesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  eyeDot: {
    width: 5.5,
    height: 5.5,
    borderRadius: 3,
    backgroundColor: '#161820',
  },
  winkEye: {
    width: 8,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: '#161820',
  },
  smile: {
    width: 16,
    height: 8,
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
    borderBottomWidth: 2.2,
    borderLeftWidth: 1.8,
    borderRightWidth: 1.8,
    borderColor: '#161820',
  },
});
