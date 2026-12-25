import { useRouter } from 'expo-router';
import React, { useMemo } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppAlert } from '@/components/AppAlertModal';
import { FilmingTicketCard } from '@/components/FilmingTicketCard';
import { GoldButton } from '@/components/GoldButton';
import { MediaCard } from '@/components/MediaCard';
import { SignInGateCard } from '@/components/SignInGateCard';
import { FLOATING_BAR_CLEARANCE, Fonts, GalleryPalette, Palette } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useCinePulse } from '@/context/CinePulseContext';
import type { UserMediaEntry } from '@/types/media';

interface MediaEntrySectionProps {
  eyebrow: string;
  title: string;
  items: UserMediaEntry[];
  onUnlog: (entry: UserMediaEntry) => void;
  delayMs?: number;
}

function MediaEntrySection({
  eyebrow,
  title,
  items,
  onUnlog,
  delayMs = 0,
}: MediaEntrySectionProps) {
  const rows = useMemo(() => {
    const chunked: UserMediaEntry[][] = [];
    for (let i = 0; i < items.length; i += 2) {
      chunked.push(items.slice(i, i + 2));
    }
    return chunked;
  }, [items]);

  return (
    <Animated.View
      entering={FadeInDown.delay(delayMs).duration(220)}
      style={styles.mediaSection}
    >
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleBlock}>
          <Text selectable={false} style={styles.eyebrow}>
            {eyebrow}
          </Text>
          <Text selectable={false} style={styles.sectionTitle}>
            {title}
          </Text>
        </View>
        <View style={styles.sectionCountPill}>
          <Text selectable={false} style={styles.sectionCountText}>
            {items.length}
          </Text>
        </View>
      </View>

      <View style={styles.gridRows}>
        {rows.map((row) => (
          <View
            key={row.map((r) => r.mediaId).join('-')}
            style={styles.columnWrapper}
          >
            {row.map((entry) => (
              <MediaCard
                key={entry.mediaId}
                media={entry.media}
                onStatusBadgePress={() => onUnlog(entry)}
              />
            ))}
            {row.length === 1 ? <View style={styles.gridSpacer} /> : null}
          </View>
        ))}
      </View>
    </Animated.View>
  );
}

export default function MyListScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { isSignedIn } = useAuth();
  const { entries, removeEntry } = useCinePulse();

  const loggedEntries = useMemo<UserMediaEntry[]>(
    () => entries.filter((entry) => entry.status !== 'watchlist'),
    [entries]
  );

  const movieEntries = useMemo<UserMediaEntry[]>(
    () => loggedEntries.filter((entry) => entry.media.media_type === 'movie'),
    [loggedEntries]
  );

  const showEntries = useMemo<UserMediaEntry[]>(
    () => loggedEntries.filter((entry) => entry.media.media_type === 'tv'),
    [loggedEntries]
  );

  const handleConfirmUnlog = (entry: UserMediaEntry) => {
    AppAlert.alert(
      'Remove Logged Title?',
      `Remove "${entry.media.title}" from your list?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => removeEntry(entry.mediaId),
        },
      ]
    );
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View pointerEvents="none" style={styles.ambientGlow} />

      {/* Header */}
      <View style={styles.headerBlock}>
        <View style={styles.headerTop}>
          <View style={styles.titleBlock}>
            <Text selectable={false} style={styles.eyebrow}>
              PERSONAL ARCHIVE
            </Text>
            <Text selectable={false} style={styles.heading}>
              My List
            </Text>
          </View>
          <Text selectable={false} style={styles.countText}>
            {isSignedIn
              ? `${loggedEntries.length} ${loggedEntries.length === 1 ? 'title' : 'titles'}`
              : 'Sign in required'}
          </Text>
        </View>
      </View>

      {!isSignedIn ? (
        <View style={styles.listContent}>
          <SignInGateCard
            title="Your Personal Lists"
            subtitle="You can browse all movies and shows freely. Sign in or create an account to log ratings and organize My Movies and My Shows."
            reason="Sign in to view and manage My List."
          />
        </View>
      ) : loggedEntries.length === 0 ? (
        <View
          style={[
            styles.emptyPage,
            { paddingBottom: insets.bottom + FLOATING_BAR_CLEARANCE * 0.6 },
          ]}
        >
          <View style={styles.ticketWrap}>
            <FilmingTicketCard
              variant="obsidian"
              interactive
              noHorizontalMargin
              title="Admit One"
              subtitle="Seat open for your first log"
              topRightText="REEL 01"
              bottomLeftText="MY LIST"
              bottomRightText="0 LOGGED"
              onPress={() => router.push('/discover')}
            />
          </View>

          <View style={styles.emptyTextBlock}>
            <Text selectable={false} style={styles.emptyHeadline}>
              Empty Box Office
            </Text>
            <Text selectable={false} style={styles.emptyCopy}>
              Rate films and series you watch to roll your personal cinema archive.
            </Text>
          </View>

          <GoldButton
            label="Discover"
            icon="explore"
            onPress={() => router.push('/discover')}
            style={styles.discoverBtn}
          />
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: insets.bottom + FLOATING_BAR_CLEARANCE },
          ]}
        >
          {movieEntries.length > 0 ? (
            <MediaEntrySection
              eyebrow="FILMS"
              title="My Movies"
              items={movieEntries}
              onUnlog={handleConfirmUnlog}
              delayMs={0}
            />
          ) : null}

          {movieEntries.length > 0 && showEntries.length > 0 ? (
            <View style={styles.sectionDivider} />
          ) : null}

          {showEntries.length > 0 ? (
            <MediaEntrySection
              eyebrow="TELEVISION"
              title="My Shows"
              items={showEntries}
              onUnlog={handleConfirmUnlog}
              delayMs={50}
            />
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.canvas,
  },
  ambientGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 180,
    experimental_backgroundImage:
      'linear-gradient(180deg, rgba(240, 214, 163, 0.07) 0%, rgba(11, 12, 16, 0) 100%)',
  },
  headerBlock: {
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  titleBlock: {
    gap: 2,
  },
  eyebrow: {
    color: Palette.textMuted,
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 1.6,
  },
  heading: {
    color: GalleryPalette.ivory,
    fontFamily: Fonts?.serif,
    fontSize: 27,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  countText: {
    color: Palette.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 18,
  },
  mediaSection: {
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  sectionTitleBlock: {
    gap: 2,
  },
  sectionTitle: {
    color: GalleryPalette.ivory,
    fontFamily: Fonts?.serif,
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.15,
  },
  sectionCountPill: {
    minWidth: 28,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: Palette.glassBg,
    borderWidth: 1,
    borderColor: Palette.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionCountText: {
    color: Palette.glassInk,
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  sectionDivider: {
    height: 1,
    backgroundColor: Palette.border,
  },
  gridRows: {
    gap: 14,
  },
  columnWrapper: {
    flexDirection: 'row',
    gap: 12,
  },
  gridSpacer: {
    flex: 1,
  },
  emptyPage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 18,
  },
  ticketWrap: {
    width: '100%',
    maxWidth: 292,
  },
  emptyTextBlock: {
    alignItems: 'center',
    gap: 6,
  },
  emptyHeadline: {
    color: Palette.textPrimary,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  emptyCopy: {
    color: Palette.textSecondary,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 280,
  },
  discoverBtn: {
    minWidth: 180,
    marginTop: 2,
  },
});
