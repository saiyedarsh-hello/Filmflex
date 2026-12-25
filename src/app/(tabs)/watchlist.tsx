import { useRouter } from 'expo-router';
import React, { useMemo, useRef, useState } from 'react';
import { FlatList, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ClapperboardIcon } from '@/components/ClapperboardIcon';
import { GoldButton } from '@/components/GoldButton';
import { MediaCard } from '@/components/MediaCard';
import { SignInGateCard } from '@/components/SignInGateCard';
import { FLOATING_BAR_CLEARANCE, Fonts, GalleryPalette, Palette } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useCinePulse } from '@/context/CinePulseContext';
import { useOnTabRepress } from '@/hooks/useOnTabRepress';
import type { MediaFilterType, UserMediaEntry } from '@/types/media';

const FILTERS: { key: MediaFilterType; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'movie', label: 'Films' },
  { key: 'tv', label: 'Series' },
];

export default function WatchlistScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { isSignedIn } = useAuth();
  const { entries } = useCinePulse();
  const [filterType, setFilterType] = useState<MediaFilterType>('all');
  const listRef = useRef<FlatList<UserMediaEntry>>(null);

  useOnTabRepress(() => {
    if (filterType !== 'all') {
      setFilterType('all');
    }
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  });

  const watchlistItems = useMemo(() => {
    return entries.filter((entry) => {
      if (entry.status !== 'watchlist') return false;
      if (filterType === 'all') return true;
      return entry.media.media_type === filterType;
    });
  }, [entries, filterType]);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View pointerEvents="none" style={styles.ambientGlow} />
      <View style={styles.headerBlock}>
        <View style={styles.headerTop}>
          <View style={styles.titleBlock}>
            <Text selectable={false} style={styles.eyebrow}>
              UP NEXT
            </Text>
            <Text selectable={false} style={styles.heading}>
              Watchlist
            </Text>
          </View>
          <Text selectable={false} style={styles.countText}>
            {isSignedIn ? `${watchlistItems.length} saved` : 'Sign in required'}
          </Text>
        </View>

        {isSignedIn ? (
          <View style={styles.filtersShell}>
            <View style={styles.filtersRow}>
              {FILTERS.map((f) => {
                const active = filterType === f.key;
                return (
                  <Pressable
                    key={f.key}
                    onPress={() => {
                      if (active) {
                        listRef.current?.scrollToOffset({ offset: 0, animated: true });
                      } else {
                        setFilterType(f.key);
                        requestAnimationFrame(() =>
                          listRef.current?.scrollToOffset({ offset: 0, animated: false })
                        );
                      }
                    }}
                    style={[styles.filterPill, active && styles.filterPillActive]}
                  >
                    <Text
                      selectable={false}
                      style={[styles.filterText, active && styles.filterTextActive]}
                    >
                      {f.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}
      </View>

      {!isSignedIn ? (
        <View
          style={[
            styles.emptyPage,
            { paddingBottom: insets.bottom + FLOATING_BAR_CLEARANCE * 0.65 },
          ]}
        >
          <SignInGateCard
            doodle="watchlist"
            title="Save Your Front-Row Seat"
            subtitle="Catch a trailer you can't miss? Sign in to build your personal queue of films & shows to watch next."
            reason="Sign in to save films & shows to your Watchlist."
          />
        </View>
      ) : watchlistItems.length === 0 ? (
        <View
          style={[
            styles.emptyPage,
            { paddingBottom: insets.bottom + FLOATING_BAR_CLEARANCE * 0.6 },
          ]}
        >
          <ClapperboardIcon />
          <View style={styles.emptyTextBlock}>
            <Text selectable={false} style={styles.emptyHeadline}>
              {filterType === 'all'
                ? 'Quiet on Set'
                : filterType === 'movie'
                ? 'No Films Cued'
                : 'No Series Cued'}
            </Text>
            <Text selectable={false} style={styles.emptyCopy}>
              {filterType === 'all'
                ? 'Your watchlist is an empty slate — cue up the titles you cannot wait to press play on.'
                : `Nothing in your ${filterType === 'movie' ? 'film' : 'series'} queue yet.`}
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
        <FlatList
          ref={listRef}
          data={watchlistItems}
          keyExtractor={(item) => item.mediaId}
          numColumns={2}
          showsVerticalScrollIndicator={false}
          removeClippedSubviews={Platform.OS === 'android'}
          initialNumToRender={8}
          maxToRenderPerBatch={8}
          windowSize={5}
          updateCellsBatchingPeriod={40}
          columnWrapperStyle={styles.columnWrapper}
          contentContainerStyle={[
            styles.gridContent,
            { paddingBottom: insets.bottom + FLOATING_BAR_CLEARANCE },
          ]}
          renderItem={({ item }) => <MediaCard media={item.media} />}
        />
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
      'linear-gradient(180deg, rgba(124, 166, 232, 0.08) 0%, rgba(11, 12, 16, 0) 100%)',
  },
  headerBlock: {
    paddingTop: 12,
    paddingBottom: 12,
    gap: 12,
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
    fontSize: 10,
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
  filtersShell: {
    paddingHorizontal: 16,
  },
  filtersRow: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    padding: 3,
    gap: 3,
    borderRadius: 999,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  filterPill: {
    paddingHorizontal: 15,
    paddingVertical: 6.5,
    borderRadius: 999,
  },
  filterPillActive: {
    backgroundColor: Palette.cardElevated,
    borderWidth: 1,
    borderColor: GalleryPalette.borderStrong,
  },
  filterText: {
    color: Palette.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  filterTextActive: {
    color: GalleryPalette.ivory,
    fontWeight: '700',
  },
  gridContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    gap: 14,
  },
  columnWrapper: {
    gap: 12,
  },
  emptyPage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 18,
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
