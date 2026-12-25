import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/Icons';
import { Palette } from '@/constants/theme';

const SPROCKET_COUNT = 12;
const REEL_SPOKES = [0, 60, 120, 180, 240, 300];
const MINI_FRAMES = ['01', '02', '03'];

function SprocketRail() {
  return (
    <View style={styles.sprocketRail}>
      {Array.from({ length: SPROCKET_COUNT }).map((_, idx) => (
        <View key={idx} style={styles.sprocketHole} />
      ))}
    </View>
  );
}

interface FilmReelEmptyCardProps {
  onPress: () => void;
}

/**
 * 35mm perforated film strip + cinema reel card shown when no custom lists exist yet.
 */
export function FilmReelEmptyCard({ onPress }: FilmReelEmptyCardProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.stripOuter, pressed && { opacity: 0.88 }]}
    >
      <SprocketRail />

      <View style={styles.stripBody}>
        {/* Cinema Reel Icon */}
        <View style={styles.reelOuter}>
          <View style={styles.reelCenterHub} />
          {REEL_SPOKES.map((deg) => (
            <View
              key={deg}
              style={[
                styles.reelHoleWrap,
                { transform: [{ rotate: `${deg}deg` }] },
              ]}
            >
              <View style={styles.reelHole} />
            </View>
          ))}
        </View>

        {/* Copy + Action */}
        <View style={styles.copyCol}>
          <View style={styles.metaRow}>
            <Text selectable={false} style={styles.metaTag}>
              35MM REEL
            </Text>
            <View style={styles.metaDot} />
            <Text selectable={false} style={styles.metaTag}>
              24 FPS
            </Text>
          </View>
          <Text selectable={false} style={styles.title}>
            Unspooled Reel
          </Text>
          <Text selectable={false} style={styles.subtitle}>
            Spin up a themed collection — double features, sci-fi picks, or comfort rewatches.
          </Text>
        </View>

        <View style={styles.plusPill}>
          <AppIcon name="add" size={16} color={Palette.goldLight} />
        </View>
      </View>

      <SprocketRail />
    </Pressable>
  );
}

interface EmptyFilmFramesProps {
  onPress: () => void;
}

/**
 * Mini 35mm film-frame slots shown inside an individual custom list that has 0 titles.
 */
export function EmptyFilmFrames({ onPress }: EmptyFilmFramesProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.miniStripOuter, pressed && { opacity: 0.86 }]}
    >
      <SprocketRail />
      <View style={styles.miniFramesRow}>
        {MINI_FRAMES.map((frameNo) => (
          <View key={frameNo} style={styles.miniFrameSlot}>
            <Text selectable={false} style={styles.miniFrameNum}>
              {frameNo}
            </Text>
            <AppIcon name="add" size={14} color={Palette.textMuted} />
          </View>
        ))}
      </View>
      <SprocketRail />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stripOuter: {
    borderRadius: 16,
    backgroundColor: '#12151E',
    borderWidth: 1,
    borderColor: 'rgba(240, 214, 163, 0.24)',
    overflow: 'hidden',
  },
  sprocketRail: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: 'rgba(7, 8, 12, 0.8)',
  },
  sprocketHole: {
    width: 12,
    height: 7,
    borderRadius: 2,
    backgroundColor: Palette.canvas,
    borderWidth: 1,
    borderColor: 'rgba(212, 220, 232, 0.16)',
  },
  stripBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  reelOuter: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Palette.cardElevated,
    borderWidth: 2,
    borderColor: Palette.goldLight,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  reelCenterHub: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Palette.goldLight,
  },
  reelHoleWrap: {
    position: 'absolute',
    width: 52,
    height: 52,
    alignItems: 'center',
    paddingTop: 7,
  },
  reelHole: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: Palette.canvas,
    borderWidth: 1,
    borderColor: 'rgba(240, 214, 163, 0.35)',
  },
  copyCol: {
    flex: 1,
    gap: 3,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaTag: {
    color: Palette.goldLight,
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 1,
  },
  metaDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: Palette.textMuted,
  },
  title: {
    color: Palette.textPrimary,
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  subtitle: {
    color: Palette.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  plusPill: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(240, 214, 163, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(240, 214, 163, 0.34)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniStripOuter: {
    borderRadius: 12,
    backgroundColor: '#10131B',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    overflow: 'hidden',
  },
  miniFramesRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  miniFrameSlot: {
    flex: 1,
    height: 54,
    borderRadius: 7,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(240, 214, 163, 0.25)',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  miniFrameNum: {
    color: Palette.textMuted,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
});
