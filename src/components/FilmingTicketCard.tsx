import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Palette } from '@/constants/theme';
import { triggerHaptic } from '@/lib/haptics';

interface FilmingTicketCardProps {
  interactive?: boolean;
  onPress?: () => void;
  title?: string;
  subtitle?: string;
  topRightText?: string;
  bottomLeftText?: string;
  bottomRightText?: string;
  noHorizontalMargin?: boolean;
  variant?: 'gradient' | 'obsidian';
}

const BARCODE_WIDTHS = [3, 1.5, 4, 2, 1.5, 3.5, 2, 4.5, 1.5, 3, 2, 3.5, 1.5, 4, 2];

export function FilmingTicketCard({
  interactive = false,
  onPress,
  title = 'Filming Underway',
  subtitle,
  topRightText = 'TOP 05',
  bottomLeftText = 'YOUR SHOWCASE',
  bottomRightText,
  noHorizontalMargin = false,
  variant = 'gradient',
}: FilmingTicketCardProps) {
  const isObsidian = variant === 'obsidian';
  const resolvedSubtitle =
    subtitle ??
    (interactive
      ? 'Tap to select 5 favorite movies'
      : 'Showcase picks coming soon');
  const resolvedBottomRight =
    bottomRightText ?? (interactive ? '0 / 5 CAST' : 'SCREENING');

  const content = (
    <View style={[styles.ticketOuter, isObsidian && styles.ticketOuterObsidian]}>
      {/* Left Barcode Stub */}
      <View style={styles.stubSection}>
        <View style={styles.barcodeColumn}>
          {BARCODE_WIDTHS.map((w, idx) => (
            <View
              key={idx}
              style={[
                styles.barcodeBar,
                isObsidian && styles.barcodeBarObsidian,
                { height: w, marginBottom: idx % 3 === 0 ? 3 : 2 },
              ]}
            />
          ))}
        </View>
      </View>

      {/* Dashed Perforation Divider + Top/Bottom Punch Notches */}
      <View style={styles.perforationCol}>
        <View style={[styles.punchNotch, styles.punchTop]} />
        <View style={[styles.dashedLine, isObsidian && styles.dashedLineObsidian]} />
        <View style={[styles.punchNotch, styles.punchBottom]} />
      </View>

      {/* Right Main Ticket Face */}
      <View style={styles.mainFace}>
        <View style={styles.ticketTopRow}>
          <Text selectable={false} style={[styles.ticketMeta, isObsidian && styles.ticketMetaObsidian]}>
            CINEPULSE
          </Text>
          <View style={[styles.ticketRule, isObsidian && styles.ticketRuleObsidian]} />
          <Text selectable={false} style={[styles.ticketMeta, isObsidian && styles.ticketMetaObsidian]}>
            {topRightText}
          </Text>
        </View>

        <View style={styles.ticketCenter}>
          <Text selectable={false} style={[styles.ticketTitle, isObsidian && styles.ticketTitleObsidian]}>
            {title}
          </Text>
          <Text selectable={false} style={[styles.ticketSub, isObsidian && styles.ticketSubObsidian]}>
            {resolvedSubtitle}
          </Text>
        </View>

        <View style={styles.ticketBottomRow}>
          <Text selectable={false} style={[styles.ticketBrand, isObsidian && styles.ticketBrandObsidian]}>
            {bottomLeftText}
          </Text>
          <Text selectable={false} style={[styles.ticketAction, isObsidian && styles.ticketActionObsidian]}>
            {resolvedBottomRight}
          </Text>
        </View>
      </View>

      {/* Right Edge Semi-Circle Notch */}
      <View style={styles.rightEdgeNotch} />
    </View>
  );

  if (interactive && onPress) {
    return (
      <Pressable
        onPress={() => {
          triggerHaptic('tap');
          onPress();
        }}
        style={({ pressed }) => [
          !noHorizontalMargin && styles.pressWrap,
          pressed && { opacity: 0.88 },
        ]}
      >
        {content}
      </Pressable>
    );
  }

  return <View style={!noHorizontalMargin ? styles.pressWrap : undefined}>{content}</View>;
}

const styles = StyleSheet.create({
  pressWrap: {
    marginHorizontal: 16,
  },
  ticketOuter: {
    flexDirection: 'row',
    height: 118,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#EBD39D',
    experimental_backgroundImage:
      'linear-gradient(112deg, #BEE58A 0%, #F0D6A3 48%, #F49F6E 100%)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
    position: 'relative',
  },
  ticketOuterObsidian: {
    backgroundColor: Palette.card,
    experimental_backgroundImage:
      'linear-gradient(135deg, #1A1F2B 0%, #12151E 100%)',
    borderWidth: 1.5,
    borderColor: 'rgba(240, 214, 163, 0.58)',
  },
  stubSection: {
    width: 68,
    paddingVertical: 14,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  barcodeColumn: {
    width: '100%',
    justifyContent: 'center',
  },
  barcodeBar: {
    width: '100%',
    backgroundColor: '#16181E',
    borderRadius: 1,
  },
  barcodeBarObsidian: {
    backgroundColor: Palette.goldLight,
    opacity: 0.85,
  },
  perforationCol: {
    width: 14,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  dashedLine: {
    flex: 1,
    marginVertical: 12,
    borderLeftWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(18, 19, 24, 0.38)',
  },
  dashedLineObsidian: {
    borderColor: 'rgba(240, 214, 163, 0.35)',
  },
  punchNotch: {
    position: 'absolute',
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: Palette.canvas,
    left: -1,
  },
  punchTop: {
    top: -8,
  },
  punchBottom: {
    bottom: -8,
  },
  mainFace: {
    flex: 1,
    paddingLeft: 10,
    paddingRight: 20,
    paddingVertical: 13,
    justifyContent: 'space-between',
  },
  ticketTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ticketRule: {
    flex: 1,
    height: 1,
    backgroundColor: 'rgba(18, 19, 24, 0.32)',
  },
  ticketRuleObsidian: {
    backgroundColor: 'rgba(240, 214, 163, 0.28)',
  },
  ticketMeta: {
    color: 'rgba(18, 19, 24, 0.78)',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  ticketMetaObsidian: {
    color: Palette.goldLight,
  },
  ticketCenter: {
    gap: 2,
  },
  ticketTitle: {
    color: '#121318',
    fontSize: 21,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  ticketTitleObsidian: {
    color: Palette.textPrimary,
  },
  ticketSub: {
    color: 'rgba(18, 19, 24, 0.72)',
    fontSize: 12,
    fontWeight: '600',
  },
  ticketSubObsidian: {
    color: Palette.textSecondary,
  },
  ticketBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ticketBrand: {
    color: '#121318',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  ticketBrandObsidian: {
    color: Palette.goldLight,
  },
  ticketAction: {
    color: 'rgba(18, 19, 24, 0.75)',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  ticketActionObsidian: {
    color: Palette.textMuted,
  },
  rightEdgeNotch: {
    position: 'absolute',
    right: -9,
    top: '50%',
    marginTop: -9,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: Palette.canvas,
  },
});
