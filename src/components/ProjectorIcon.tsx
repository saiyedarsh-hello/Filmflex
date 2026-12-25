import React from 'react';
import { StyleSheet, View } from 'react-native';

import { Palette } from '@/constants/theme';

const SMALL_REEL_ANGLES = [0, 72, 144, 216, 288];
const LARGE_REEL_ANGLES = [0, 60, 120, 180, 240, 300];

interface ReelWheelProps {
  size: number;
  angles: number[];
  holeSize: number;
  holeInset: number;
}

function ReelWheel({ size, angles, holeSize, holeInset }: ReelWheelProps) {
  return (
    <View
      style={[
        styles.reel,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
        },
      ]}
    >
      <View style={styles.reelHub} />
      {angles.map((deg) => (
        <View
          key={deg}
          style={[
            styles.reelSpokeWrap,
            {
              width: size,
              height: size,
              paddingTop: holeInset,
              transform: [{ rotate: `${deg}deg` }],
            },
          ]}
        >
          <View
            style={[
              styles.reelHole,
              {
                width: holeSize,
                height: holeSize,
                borderRadius: holeSize / 2,
              },
            ]}
          />
        </View>
      ))}
    </View>
  );
}

/**
 * Pure-RN vintage film projector illustration inspired by classic cinema icons,
 * styled in CinePulse's obsidian and champagne-gold theme without a background circle.
 */
export function ProjectorIcon() {
  return (
    <View style={styles.container}>
      {/* Upper film reels */}
      <View style={styles.reelsRow}>
        <View style={styles.rearReelOffset}>
          <ReelWheel size={44} angles={SMALL_REEL_ANGLES} holeSize={8} holeInset={6} />
        </View>
        <ReelWheel size={56} angles={LARGE_REEL_ANGLES} holeSize={9.5} holeInset={7.5} />
      </View>

      {/* Main projector chassis + flared lens */}
      <View style={styles.chassisRow}>
        <View style={styles.body}>
          <View style={styles.bodyAccentStripe} />
          <View style={styles.statusDot} />
        </View>

        <View style={styles.lensAssembly}>
          <View style={styles.lensCollar} />
          <View style={styles.lensCone} />
        </View>
      </View>

      {/* Angled projector feet */}
      <View style={styles.feetRow}>
        <View style={[styles.foot, styles.footLeft]} />
        <View style={[styles.foot, styles.footRight]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 146,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reelsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
    marginRight: 20,
    marginBottom: -5,
    zIndex: 2,
  },
  rearReelOffset: {
    marginBottom: 1,
  },
  reel: {
    backgroundColor: Palette.cardElevated,
    borderWidth: 1.5,
    borderColor: 'rgba(240, 214, 163, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  reelHub: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: Palette.goldLight,
  },
  reelSpokeWrap: {
    position: 'absolute',
    alignItems: 'center',
  },
  reelHole: {
    backgroundColor: Palette.canvas,
    borderWidth: 1,
    borderColor: 'rgba(240, 214, 163, 0.35)',
  },
  chassisRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  body: {
    width: 78,
    height: 46,
    borderRadius: 10,
    backgroundColor: Palette.card,
    borderWidth: 1.5,
    borderColor: 'rgba(240, 214, 163, 0.72)',
    justifyContent: 'space-between',
    padding: 8,
  },
  bodyAccentStripe: {
    width: 34,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: 'rgba(212, 220, 232, 0.22)',
    marginTop: 4,
  },
  statusDot: {
    alignSelf: 'flex-end',
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Palette.coral,
  },
  lensAssembly: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: -1,
  },
  lensCollar: {
    width: 7,
    height: 18,
    backgroundColor: Palette.cardElevated,
    borderTopWidth: 1.5,
    borderBottomWidth: 1.5,
    borderColor: 'rgba(240, 214, 163, 0.72)',
  },
  lensCone: {
    width: 0,
    height: 32,
    borderRightWidth: 18,
    borderRightColor: Palette.cardElevated,
    borderTopWidth: 7,
    borderTopColor: 'transparent',
    borderBottomWidth: 7,
    borderBottomColor: 'transparent',
  },
  feetRow: {
    width: 78,
    marginRight: 24,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    marginTop: -1,
  },
  foot: {
    width: 11,
    height: 8,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
    backgroundColor: Palette.cardElevated,
    borderWidth: 1.5,
    borderTopWidth: 0,
    borderColor: 'rgba(240, 214, 163, 0.65)',
  },
  footLeft: {
    transform: [{ skewX: '-16deg' }],
  },
  footRight: {
    transform: [{ skewX: '16deg' }],
  },
});
