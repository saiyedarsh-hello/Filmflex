import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { FlatList, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GoldButton } from '@/components/GoldButton';
import { MediaCard } from '@/components/MediaCard';
import { FLOATING_BAR_CLEARANCE, Palette } from '@/constants/theme';
import { useCinePulse } from '@/context/CinePulseContext';
import type { MediaFilterType } from '@/types/media';

const FILTERS: { key: MediaFilterType; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'movie', label: 'Films' },
  { key: 'tv', label: 'Series' },
];

export default function WatchlistScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { entries } = useCinePulse();
  const [filterType, setFilterType] = useState<MediaFilterType>('all');

  const watchlistItems = useMemo(() => {
    return entries.filter((entry) => {
      if (entry.status !== 'watchlist') return false;
      if (filterType === 'all') return true;
      return entry.media.media_type === filterType;
    });
  }, [entries, filterType]);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.headerBlock}>
        <View style={styles.headerTop}>
          <Text selectable={false} style={styles.heading}>
            Watchlist
          </Text>
          <Text selectable={false} style={styles.countText}>
            {watchlistItems.length} {watchlistItems.length === 1 ? 'saved' : 'saved'}
          </Text>
        </View>

        <View style={styles.filtersRow}>
          {FILTERS.map((f) => {
            const active = filterType === f.key;
            return (
              <Pressable
                key={f.key}
                onPress={() => setFilterType(f.key)}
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

      <FlatList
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
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <Text selectable={false} style={styles.emptyTitle}>
              Nothing in your Watchlist
            </Text>
            <Text selectable={false} style={styles.emptySubtitle}>
              Tap Watchlist on any title detail page or press & hold a poster card to save it here.
            </Text>
            <GoldButton
              label="Browse Discover"
              compact
              onPress={() => router.push('/discover')}
              style={{ marginTop: 4 }}
            />
          </View>
        }
        renderItem={({ item }) => <MediaCard media={item.media} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.canvas,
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
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  heading: {
    color: Palette.textPrimary,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  countText: {
    color: Palette.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  filtersRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  filterPillActive: {
    backgroundColor: Palette.goldTint,
    borderColor: Palette.goldBorder,
  },
  filterText: {
    color: Palette.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  filterTextActive: {
    color: Palette.goldLight,
  },
  gridContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    gap: 14,
  },
  columnWrapper: {
    gap: 12,
  },
  emptyCard: {
    marginTop: 24,
    padding: 20,
    borderRadius: 18,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.border,
    alignItems: 'flex-start',
    gap: 8,
  },
  emptyTitle: {
    color: Palette.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  emptySubtitle: {
    color: Palette.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
});
