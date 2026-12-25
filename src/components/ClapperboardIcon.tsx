import React from 'react';
import { StyleSheet, View } from 'react-native';

import { Palette } from '@/constants/theme';

const STRIPES = [0, 1, 2, 3];

/**
 * Pure-RN cinema clapperboard illustration styled to match the CinePulse
 * obsidian, champagne-gold, and frosted-ivory palette.
 */
export function ClapperboardIcon() {
  return (
    <View style={styles.container}>
      {/* Top hinged clapper bar */}
      <View style={styles.topClapper}>
        <View style={styles.stripeRow}>
          {STRIPES.map((i) => (
            <View key={i} style={[styles.stripe, styles.stripeTop]} />
          ))}
        </View>
      </View>

      {/* Main clapper body */}
      <View style={styles.boardBody}>
        {/* Lower matching stripe strip */}
        <View style={styles.bottomClapperStrip}>
          <View style={styles.stripeRow}>
            {STRIPES.map((i) => (
              <View key={i} style={[styles.stripe, styles.stripeBottom]} />
            ))}
          </View>
        </View>

        {/* Chalkboard inner slate frame */}
        <View style={styles.slateArea}>
          <View style={styles.innerFrame}>
            <View style={styles.slateLineShort} />
            <View style={styles.slateLineRow}>
              <View style={styles.slateDot} />
              <View style={styles.slateLineLong} />
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

const BOARD_WIDTH = 128;

const styles = StyleSheet.create({
  container: {
    width: BOARD_WIDTH + 16,
    height: 118,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 6,
  },
  topClapper: {
    width: BOARD_WIDTH,
    height: 20,
    borderRadius: 5,
    backgroundColor: Palette.cardElevated,
    borderWidth: 1.5,
    borderColor: 'rgba(240, 214, 163, 0.65)',
    overflow: 'hidden',
    transform: [{ translateY: -9 }, { translateX: -1 }, { rotate: '-11deg' }],
  },
  boardBody: {
    width: BOARD_WIDTH,
    height: 82,
    borderRadius: 10,
    backgroundColor: Palette.card,
    borderWidth: 1.5,
    borderColor: 'rgba(240, 214, 163, 0.65)',
    overflow: 'hidden',
  },
  bottomClapperStrip: {
    height: 20,
    backgroundColor: Palette.cardElevated,
    borderBottomWidth: 1.5,
    borderBottomColor: 'rgba(240, 214, 163, 0.5)',
    overflow: 'hidden',
  },
  stripeRow: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  stripe: {
    width: 16,
    height: 32,
    backgroundColor: Palette.goldLight,
    opacity: 0.9,
  },
  stripeTop: {
    transform: [{ skewX: '-24deg' }],
  },
  stripeBottom: {
    transform: [{ skewX: '24deg' }],
  },
  slateArea: {
    flex: 1,
    padding: 7,
  },
  innerFrame: {
    flex: 1,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: 'rgba(220, 230, 245, 0.32)',
    backgroundColor: 'rgba(11, 12, 16, 0.65)',
    paddingHorizontal: 10,
    paddingVertical: 8,
    justifyContent: 'flex-end',
    gap: 6,
  },
  slateLineShort: {
    width: '48%',
    height: 2.5,
    borderRadius: 2,
    backgroundColor: 'rgba(240, 214, 163, 0.32)',
  },
  slateLineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  slateDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: Palette.blue,
    opacity: 0.8,
  },
  slateLineLong: {
    flex: 1,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: 'rgba(212, 220, 232, 0.24)',
  },
});
