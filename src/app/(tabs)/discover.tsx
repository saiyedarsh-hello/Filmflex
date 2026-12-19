import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GoldButton } from '@/components/GoldButton';
import { CloseIcon, SearchIcon } from '@/components/Icons';
import { MediaCard } from '@/components/MediaCard';
import { DISCOVER_GENRES, FLOATING_BAR_CLEARANCE, Palette } from '@/constants/theme';
import { fetchDiscoverFeed, fetchSearchMedia } from '@/lib/api';
import type { Media, MediaFilterType } from '@/types/media';

const TYPE_FILTERS: { key: MediaFilterType; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'movie', label: 'Films' },
  { key: 'tv', label: 'Series' },
];

export default function DiscoverScreen() {
  const insets = useSafeAreaInsets();

  const [query, setQuery] = useState('');
  const [mediaType, setMediaType] = useState<MediaFilterType>('all');
  const [genre, setGenre] = useState<string>('All');
  const [items, setItems] = useState<Media[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const trimmedQuery = query.trim();

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(
      async () => {
        setIsLoading(true);
        setErrorMsg(null);
        setPage(1);
        try {
          if (trimmedQuery) {
            const searchResults = await fetchSearchMedia(trimmedQuery, mediaType, controller.signal);
            if (!controller.signal.aborted) {
              const filtered =
                genre === 'All'
                  ? searchResults
                  : searchResults.filter((m) =>
                      m.genres?.some((g) => g.toLowerCase().includes(genre.toLowerCase()))
                    );
              setItems(filtered);
              setHasMore(false);
            }
          } else {
            const data = await fetchDiscoverFeed({
              type: mediaType,
              genre,
              page: 1,
              signal: controller.signal,
            });
            if (!controller.signal.aborted) {
              setItems(data.results);
              setHasMore(data.hasMore);
            }
          }
        } catch (err) {
          if ((err as Error).name !== 'AbortError' && !controller.signal.aborted) {
            setErrorMsg('Failed to load discover feed. Check your Next.js server.');
          }
        } finally {
          if (!controller.signal.aborted) {
            setIsLoading(false);
          }
        }
      },
      trimmedQuery ? 260 : 0
    );

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmedQuery, mediaType, genre]);

  const handleLoadMore = useCallback(async () => {
    if (isLoadingMore || !hasMore || trimmedQuery) return;
    const nextPage = page + 1;
    setIsLoadingMore(true);
    try {
      const data = await fetchDiscoverFeed({
        type: mediaType,
        genre,
        page: nextPage,
      });
      setItems((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        const merged = [...prev];
        for (const item of data.results) {
          if (!seen.has(item.id)) {
            seen.add(item.id);
            merged.push(item);
          }
        }
        return merged;
      });
      setPage(nextPage);
      setHasMore(data.hasMore);
    } catch {
      // Keep existing items on pagination error
    } finally {
      setIsLoadingMore(false);
    }
  }, [genre, hasMore, isLoadingMore, mediaType, page, trimmedQuery]);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.headerBlock}>
        <Text selectable={false} style={styles.heading}>
          Discover
        </Text>

        {/* Search Input */}
        <View style={styles.searchBar}>
          <SearchIcon size={17} color={Palette.textSecondary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search movies or TV series..."
            placeholderTextColor={Palette.textMuted}
            returnKeyType="search"
            autoCorrect={false}
            style={styles.searchInput}
          />
          {query.length > 0 ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <CloseIcon size={15} color={Palette.textSecondary} />
            </Pressable>
          ) : null}
        </View>

        {/* All / Films / Series filter */}
        <View style={styles.typeRow}>
          {TYPE_FILTERS.map((tab) => {
            const active = mediaType === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => setMediaType(tab.key)}
                style={[styles.typePill, active && styles.typePillActive]}
              >
                <Text selectable={false} style={[styles.typeText, active && styles.typeTextActive]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Genre Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.genreRow}
        >
          {DISCOVER_GENRES.map((g) => {
            const active = genre === g;
            return (
              <Pressable
                key={g}
                onPress={() => setGenre(g)}
                style={[styles.genrePill, active && styles.genrePillActive]}
              >
                <Text
                  selectable={false}
                  style={[styles.genreText, active && styles.genreTextActive]}
                >
                  {g}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Palette.goldLight} />
        </View>
      ) : errorMsg ? (
        <View style={styles.centered}>
          <Text selectable={false} style={styles.errorText}>
            {errorMsg}
          </Text>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          numColumns={2}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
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
            <View style={styles.centered}>
              <Text selectable={false} style={styles.emptyText}>
                No titles found for this filter.
              </Text>
            </View>
          }
          ListFooterComponent={
            hasMore && !trimmedQuery ? (
              <View style={styles.footer}>
                {isLoadingMore ? (
                  <ActivityIndicator color={Palette.goldLight} />
                ) : (
                  <GoldButton label="Load More" onPress={handleLoadMore} />
                )}
              </View>
            ) : null
          }
          renderItem={({ item }) => <MediaCard media={item} />}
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
  headerBlock: {
    paddingTop: 12,
    paddingBottom: 10,
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
  },
  heading: {
    paddingHorizontal: 16,
    color: Palette.textPrimary,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  searchBar: {
    marginHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 42,
    borderRadius: 14,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    color: Palette.textPrimary,
    fontSize: 14,
    paddingVertical: 0,
  },
  typeRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
  },
  typePill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  typePillActive: {
    backgroundColor: Palette.goldTint,
    borderColor: Palette.goldBorder,
  },
  typeText: {
    color: Palette.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  typeTextActive: {
    color: Palette.goldLight,
  },
  genreRow: {
    paddingHorizontal: 16,
    gap: 8,
  },
  genrePill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  genrePillActive: {
    backgroundColor: Palette.cardElevated,
    borderColor: Palette.textPrimary,
  },
  genreText: {
    color: Palette.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  genreTextActive: {
    color: Palette.textPrimary,
  },
  gridContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    gap: 14,
  },
  columnWrapper: {
    gap: 12,
  },
  footer: {
    paddingTop: 10,
    paddingBottom: 8,
    alignItems: 'center',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 36,
  },
  emptyText: {
    color: Palette.textSecondary,
    fontSize: 14,
  },
  errorText: {
    color: Palette.coral,
    fontSize: 13,
    textAlign: 'center',
  },
});
