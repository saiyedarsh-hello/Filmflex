import React from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { GoldButton } from '@/components/GoldButton';
import { AppIcon } from '@/components/Icons';
import { Palette } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';

export type SignInGateDoodle = 'friends' | 'watchlist' | 'lock';

interface SignInGateCardProps {
  title: string;
  subtitle: string;
  reason?: string;
  doodle?: SignInGateDoodle;
  compact?: boolean;
  style?: ViewStyle;
}

/**
 * Hand-crafted cinema buddies + speech-bubble pop doodle for the Friends sign-in gate.
 */
function FriendsSignInDoodle() {
  return (
    <View style={doodleStyles.stage}>
      <Text selectable={false} style={[doodleStyles.sparkle, doodleStyles.spLeft]}>
        ✦
      </Text>
      <Text selectable={false} style={[doodleStyles.sparkle, doodleStyles.spTop]}>
        ✧
      </Text>
      <Text selectable={false} style={[doodleStyles.sparkle, doodleStyles.spRight]}>
        ✦
      </Text>

      {/* Floating cinema recommendation speech pill above the buddies */}
      <View style={doodleStyles.speechBubble}>
        <AppIcon name="play" size={11} color="#161206" />
        <Text selectable={false} style={doodleStyles.speechText}>
          WATCH THIS!
        </Text>
        <View style={doodleStyles.speechTail} />
      </View>

      <View style={doodleStyles.buddiesRow}>
        {/* Left buddy with retro 3D glasses */}
        <View style={[doodleStyles.buddy, doodleStyles.buddyPeach]}>
          <View style={doodleStyles.glassesRow}>
            <View style={[doodleStyles.lens, doodleStyles.lensCyan]} />
            <View style={doodleStyles.bridge} />
            <View style={[doodleStyles.lens, doodleStyles.lensCoral]} />
          </View>
          <View style={doodleStyles.smile} />
        </View>

        {/* Center spark badge */}
        <View style={doodleStyles.middleBadge}>
          <AppIcon name="favorite" size={12} color={Palette.goldLight} />
        </View>

        {/* Right buddy with joyful eyes */}
        <View style={[doodleStyles.buddy, doodleStyles.buddyMint]}>
          <View style={doodleStyles.eyesRow}>
            <View style={doodleStyles.eyeDot} />
            <View style={doodleStyles.winkArc} />
          </View>
          <View style={doodleStyles.smile} />
        </View>
      </View>
    </View>
  );
}

/**
 * Hand-crafted perforated gold cinema ticket + bookmark ribbon doodle for the Watchlist gate.
 */
function WatchlistSignInDoodle() {
  return (
    <View style={doodleStyles.stage}>
      <View style={doodleStyles.ticketGlow} />

      <Text selectable={false} style={[doodleStyles.sparkle, doodleStyles.spLeft]}>
        ✦
      </Text>
      <Text selectable={false} style={[doodleStyles.sparkle, doodleStyles.spTop]}>
        ✧
      </Text>
      <Text selectable={false} style={[doodleStyles.sparkle, doodleStyles.spRight]}>
        ✦
      </Text>

      {/* Tilted front-row cinema ticket */}
      <View style={doodleStyles.ticketCard}>
        <View style={doodleStyles.ticketHeader}>
          <Text selectable={false} style={doodleStyles.ticketBadgeText}>
            ADMIT ONE
          </Text>
          <AppIcon name="star" size={12} color="#161206" />
        </View>

        <View style={doodleStyles.ticketDivider}>
          <View style={[doodleStyles.notch, doodleStyles.notchLeft]} />
          <View style={doodleStyles.perfRow}>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <View key={i} style={doodleStyles.perfDot} />
            ))}
          </View>
          <View style={[doodleStyles.notch, doodleStyles.notchRight]} />
        </View>

        <View style={doodleStyles.ticketBody}>
          <Text selectable={false} style={doodleStyles.ticketTitle}>
            NEXT UP
          </Text>
          <View style={doodleStyles.ticketBars}>
            <View style={doodleStyles.ticketBarLong} />
            <View style={doodleStyles.ticketBarShort} />
          </View>
        </View>
      </View>

      {/* Floating bookmark badge tucked cleanly on the right corner */}
      <View style={doodleStyles.bookmarkBadge}>
        <AppIcon name="bookmark" size={16} color={Palette.goldLight} />
      </View>
    </View>
  );
}

export function SignInGateCard({
  title,
  subtitle,
  reason,
  doodle = 'lock',
  compact = false,
  style,
}: SignInGateCardProps) {
  const { openAuthModal } = useAuth();
  const isIllustrated = !compact && (doodle === 'friends' || doodle === 'watchlist');

  if (isIllustrated) {
    return (
      <View style={[styles.editorialWrap, style]}>
        {doodle === 'friends' ? <FriendsSignInDoodle /> : <WatchlistSignInDoodle />}

        <View style={styles.editorialTextBlock}>
          <Text selectable={false} style={styles.editorialTitle}>
            {title}
          </Text>
          <Text selectable={false} style={styles.editorialSubtitle}>
            {subtitle}
          </Text>
        </View>

        <GoldButton
          variant="accent"
          label="Sign In / Create Account"
          icon="person"
          onPress={() => openAuthModal(reason || subtitle)}
          style={styles.editorialCta}
        />
      </View>
    );
  }

  return (
    <View style={[styles.card, compact && styles.cardCompact, style]}>
      <View style={styles.iconCircle}>
        <AppIcon name="lock" size={20} color={Palette.goldLight} />
      </View>
      <Text selectable={false} style={styles.title}>
        {title}
      </Text>
      <Text selectable={false} style={styles.subtitle}>
        {subtitle}
      </Text>
      <GoldButton
        label="Sign In / Create Account"
        icon="person"
        compact={compact}
        onPress={() => openAuthModal(reason || subtitle)}
        style={{ marginTop: 4 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  editorialWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
    paddingHorizontal: 14,
  },
  editorialTextBlock: {
    alignItems: 'center',
    gap: 7,
  },
  editorialTitle: {
    color: Palette.textPrimary,
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  editorialSubtitle: {
    color: Palette.textSecondary,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 295,
  },
  editorialCta: {
    minWidth: 228,
    marginTop: 2,
  },
  card: {
    padding: 22,
    borderRadius: 22,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.glassBorder,
    alignItems: 'center',
    gap: 10,
  },
  cardCompact: {
    padding: 18,
    alignItems: 'flex-start',
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Palette.glassBg,
    experimental_backgroundImage: Palette.glassGradient,
    borderWidth: 1,
    borderColor: Palette.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: Palette.textPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
  subtitle: {
    color: Palette.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
});

const doodleStyles = StyleSheet.create({
  stage: {
    width: 196,
    height: 142,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 8,
    position: 'relative',
  },
  ticketGlow: {
    position: 'absolute',
    width: 152,
    height: 92,
    borderRadius: 50,
    backgroundColor: 'rgba(240, 214, 163, 0.12)',
    bottom: 14,
  },
  sparkle: {
    position: 'absolute',
    fontSize: 13,
    fontWeight: '700',
  },
  spLeft: {
    top: 22,
    left: 16,
    color: Palette.goldLight,
  },
  spTop: {
    top: 4,
    right: 40,
    color: '#5CE6CD',
    fontSize: 11,
  },
  spRight: {
    top: 34,
    right: 12,
    color: '#FF7E7E',
  },
  speechBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFD426',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    marginBottom: 14,
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  speechText: {
    color: '#161206',
    fontSize: 10.5,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  speechTail: {
    position: 'absolute',
    bottom: -6,
    left: '44%',
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 7,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#FFD426',
  },
  buddiesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buddy: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderWidth: 2,
    borderColor: '#12151E',
  },
  buddyPeach: {
    backgroundColor: '#FFD7D0',
    transform: [{ rotate: '-6deg' }],
    marginRight: -8,
  },
  buddyMint: {
    backgroundColor: '#BCEEE4',
    transform: [{ rotate: '6deg' }],
    marginLeft: -8,
  },
  glassesRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  lens: {
    width: 15,
    height: 11,
    borderRadius: 3,
    borderWidth: 1.5,
    borderColor: '#1A1C24',
  },
  lensCyan: {
    backgroundColor: '#56D6E8',
  },
  lensCoral: {
    backgroundColor: '#FF6B78',
  },
  bridge: {
    width: 4,
    height: 2,
    backgroundColor: '#1A1C24',
  },
  eyesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  eyeDot: {
    width: 5.5,
    height: 5.5,
    borderRadius: 3,
    backgroundColor: '#1A1C24',
  },
  winkArc: {
    width: 8,
    height: 4,
    borderBottomWidth: 2,
    borderColor: '#1A1C24',
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 6,
  },
  smile: {
    width: 14,
    height: 7,
    borderBottomWidth: 2,
    borderColor: '#1A1C24',
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
  },
  middleBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Palette.cardElevated,
    borderWidth: 2,
    borderColor: Palette.goldBorder,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 3,
  },
  ticketCard: {
    width: 140,
    borderRadius: 16,
    backgroundColor: Palette.cardElevated,
    borderWidth: 1.5,
    borderColor: 'rgba(240, 214, 163, 0.58)',
    overflow: 'hidden',
    transform: [{ rotate: '-5deg' }],
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  ticketHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Palette.goldLight,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  ticketBadgeText: {
    color: '#161206',
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 1.1,
  },
  ticketDivider: {
    height: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  notch: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: Palette.canvas,
    borderWidth: 1.5,
    borderColor: 'rgba(240, 214, 163, 0.58)',
  },
  notchLeft: {
    left: -8,
  },
  notchRight: {
    right: -8,
  },
  perfRow: {
    flexDirection: 'row',
    gap: 7,
  },
  perfDot: {
    width: 6,
    height: 2,
    borderRadius: 1,
    backgroundColor: 'rgba(240, 214, 163, 0.4)',
  },
  ticketBody: {
    paddingHorizontal: 14,
    paddingTop: 4,
    paddingBottom: 14,
    gap: 7,
  },
  ticketTitle: {
    color: Palette.textPrimary,
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  ticketBars: {
    gap: 5,
  },
  ticketBarLong: {
    width: '86%',
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(244, 246, 250, 0.16)',
  },
  ticketBarShort: {
    width: '52%',
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(240, 214, 163, 0.35)',
  },
  bookmarkBadge: {
    position: 'absolute',
    right: 22,
    bottom: 6,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Palette.card,
    borderWidth: 1.5,
    borderColor: Palette.goldBorder,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '8deg' }],
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
});
