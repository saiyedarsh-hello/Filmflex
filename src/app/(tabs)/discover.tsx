import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  DiscoverShelfRow,
  SPOTIFY_SHELVES,
  SpotifyCategoryGrid,
} from '@/components/DiscoverBrowseSection';
import { GoldButton } from '@/components/GoldButton';
import { AppIcon, BackArrowIcon, CloseIcon, PlusIcon, SearchIcon } from '@/components/Icons';
import { MediaCard } from '@/components/MediaCard';
import { SpringPressable } from '@/components/SpringPressable';
import {
  FLOATING_BAR_CLEARANCE,
  Fonts,
  GalleryPalette,
  Palette,
} from '@/constants/theme';
import { useCinePulse } from '@/context/CinePulseContext';
import { useOnTabRepress } from '@/hooks/useOnTabRepress';
import { fetchDiscoverFeed, fetchSearchMedia } from '@/lib/api';
import { triggerHaptic } from '@/lib/haptics';
import { getMediaRouteTarget, getMediaYear, resolveImageUrl } from '@/lib/media-utils';
import { useNetworkStatus } from '@/lib/network';
import type { Media, MediaFilterType } from '@/types/media';

const TYPE_FILTERS: { key: MediaFilterType; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'movie', label: 'Films' },
  { key: 'tv', label: 'Series' },
];

export default function DiscoverScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { openLogSheet, openRecommendSheet } = useCinePulse();

  const [query, setQuery] = useState('');
  const [mediaType, setMediaType] = useState<MediaFilterType>('all');
  const [genre, setGenre] = useState<string>('All');
  const [items, setItems] = useState<Media[]>([]);
  const [shelvesData, setShelvesData] = useState<Record<string, Media[]>>({});
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const flatListRef = useRef<FlatList<Media>>(null);
  const { isOffline, reconnectTick } = useNetworkStatus();
  const trimmedQuery = query.trim();
  const isBrowseMode = !trimmedQuery && genre === 'All';

  const scrollToTop = useCallback((animated = true) => {
    flatListRef.current?.scrollToOffset({ offset: 0, animated });
  }, []);

  const resetToDiscoverRoot = useCallback(() => {
    setQuery('');
    setGenre('All');
    setMediaType('all');
    requestAnimationFrame(() => scrollToTop(true));
  }, [scrollToTop]);

  // Tapping Discover tab again returns from any genre/search sub-view to main Discover at the top
  useOnTabRepress(() => {
    if (!isBrowseMode || mediaType !== 'all') {
      resetToDiscoverRoot();
    } else {
      scrollToTop(true);
    }
  });

  // Hardware back gesture inside a Discover genre/search returns to main Discover instead of Home
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        if (!isBrowseMode) {
          triggerHaptic('tap');
          setQuery('');
          setGenre('All');
          requestAnimationFrame(() => scrollToTop(true));
          return true;
        }
        return false;
      });
      return () => subscription.remove();
    }, [isBrowseMode, scrollToTop])
  );

  useEffect(() => {
    void reconnectTick;
    const controller = new AbortController();
    const timer = setTimeout(
      async () => {
        setIsLoading(true);
        setErrorMsg(null);
        setPage(1);
        setSpotlightIndex(0);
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
          } else if (genre === 'All') {
            const [mainRes, ...shelfResults] = await Promise.allSettled([
              fetchDiscoverFeed({
                type: mediaType,
                genre: 'All',
                page: 1,
                signal: controller.signal,
              }),
              ...SPOTIFY_SHELVES.map((shelf) =>
                fetchDiscoverFeed({
                  type: mediaType,
                  genre: shelf.genre,
                  page: 1,
                  signal: controller.signal,
                })
              ),
            ]);

            if (!controller.signal.aborted) {
              if (mainRes.status === 'fulfilled') {
                setItems(mainRes.value.results);
                setHasMore(mainRes.value.hasMore);
              } else {
                setErrorMsg('Failed to load discover feed. Check your connection.');
              }

              const nextShelves: Record<string, Media[]> = {};
              SPOTIFY_SHELVES.forEach((shelf, idx) => {
                const res = shelfResults[idx];
                if (res && res.status === 'fulfilled') {
                  nextShelves[shelf.genre] = res.value.results;
                }
              });
              setShelvesData(nextShelves);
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
            setErrorMsg('Failed to load discover feed. Check your connection.');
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
  }, [trimmedQuery, mediaType, genre, reconnectTick]);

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

  const spotlightPool = !trimmedQuery ? items.slice(0, 6) : [];
  const activeIdx = spotlightPool.length > 0 ? spotlightIndex % spotlightPool.length : 0;
  const centerItem = spotlightPool[activeIdx];
  const leftItem =
    spotlightPool.length > 1
      ? spotlightPool[(activeIdx - 1 + spotlightPool.length) % spotlightPool.length]
      : undefined;
  const rightItem =
    spotlightPool.length > 2
      ? spotlightPool[(activeIdx + 1) % spotlightPool.length]
      : undefined;

  const cycleSpotlight = (delta: number) => {
    if (spotlightPool.length <= 1) return;
    triggerHaptic('tap');
    setSpotlightIndex((prev) => (prev + delta + spotlightPool.length) % spotlightPool.length);
  };

  const handleSelectGenre = (nextGenre: string) => {
    triggerHaptic('tap');
    setGenre(nextGenre);
    requestAnimationFrame(() => scrollToTop(false));
  };

  const activeShelfTitle =
    SPOTIFY_SHELVES.find((s) => s.genre === genre)?.title ||
    (genre === 'All' ? 'All Cinema' : genre);

  const spotlightDeck =
    centerItem && leftItem && rightItem ? (
      <View style={styles.spotlightSection}>
        <View style={styles.spotlightHeaderRow}>
          <Text selectable={false} style={styles.browseLabel}>
            Picked for Tonight
          </Text>
          <Text selectable={false} style={styles.browseSubTag}>
            SHUFFLE DECK
          </Text>
        </View>

        <View style={styles.spotlightCardShell}>
          <View pointerEvents="none" style={styles.spotlightAura} />

          <View style={styles.deckStage}>
            <Pressable
              onPress={() => cycleSpotlight(-1)}
              style={[styles.sideDeckCard, styles.leftDeckCard]}
            >
              <Image
                source={{ uri: resolveImageUrl(leftItem.poster_path, 'w342') || undefined }}
                recyclingKey={`spot-l-${leftItem.id}`}
                style={styles.deckImg}
                contentFit="cover"
                cachePolicy="memory-disk"
              />
              <View pointerEvents="none" style={styles.sideDim} />
            </Pressable>

            <Pressable
              onPress={() => cycleSpotlight(1)}
              style={[styles.sideDeckCard, styles.rightDeckCard]}
            >
              <Image
                source={{ uri: resolveImageUrl(rightItem.poster_path, 'w342') || undefined }}
                recyclingKey={`spot-r-${rightItem.id}`}
                style={styles.deckImg}
                contentFit="cover"
                cachePolicy="memory-disk"
              />
              <View pointerEvents="none" style={styles.sideDim} />
            </Pressable>

            <Pressable
              onPress={() => router.push(getMediaRouteTarget(centerItem))}
              style={({ pressed }) => [styles.centerDeckCard, pressed && { opacity: 0.9 }]}
            >
              <Image
                source={{ uri: resolveImageUrl(centerItem.poster_path, 'w342') || undefined }}
                recyclingKey={`spot-c-${centerItem.id}`}
                style={styles.deckImg}
                contentFit="cover"
                cachePolicy="memory-disk"
              />
              <View pointerEvents="none" style={styles.centerCardScrim} />

              {centerItem.vote_average && centerItem.vote_average > 0 ? (
                <View style={styles.centerScorePill}>
                  <AppIcon name="star" size={10} color={Palette.goldLight} />
                  <Text selectable={false} style={styles.centerScoreText}>
                    {centerItem.vote_average.toFixed(1)}
                  </Text>
                </View>
              ) : null}

              <View style={styles.centerCornerActions}>
                <SpringPressable
                  onPress={(e) => {
                    e.stopPropagation();
                    triggerHaptic('tap');
                    openRecommendSheet(centerItem);
                  }}
                  hitSlop={6}
                  style={styles.centerQuickBtn}
                >
                  <AppIcon name="send" size={13} color={Palette.glassInk} />
                </SpringPressable>
                <SpringPressable
                  onPress={(e) => {
                    e.stopPropagation();
                    triggerHaptic('tap');
                    openLogSheet(centerItem);
                  }}
                  hitSlop={6}
                  style={styles.centerQuickBtn}
                >
                  <PlusIcon size={15} color={Palette.glassInk} />
                </SpringPressable>
              </View>
            </Pressable>
          </View>

          <View style={styles.spotlightFooter}>
            <SpringPressable
              onPress={() => {
                triggerHaptic('tick');
                cycleSpotlight(-1);
              }}
              hitSlop={10}
              style={styles.deckNavBtn}
            >
              <AppIcon name="chevron_left" size={18} color={Palette.glassInk} />
            </SpringPressable>

            <Pressable
              onPress={() => router.push(getMediaRouteTarget(centerItem))}
              style={styles.spotlightMeta}
            >
              <Text selectable={false} numberOfLines={1} style={styles.spotlightTitle}>
                {centerItem.title}
              </Text>
              <Text selectable={false} numberOfLines={1} style={styles.spotlightSub}>
                {centerItem.media_type === 'tv' ? 'Series' : 'Film'}
                {getMediaYear(centerItem.release_date)
                  ? ` · ${getMediaYear(centerItem.release_date)}`
                  : ''}
                {centerItem.genres?.[0] ? ` · ${centerItem.genres[0]}` : ''}
              </Text>
            </Pressable>

            <SpringPressable
              onPress={() => {
                triggerHaptic('tick');
                cycleSpotlight(1);
              }}
              hitSlop={10}
              style={styles.deckNavBtn}
            >
              <AppIcon name="chevron_right" size={18} color={Palette.glassInk} />
            </SpringPressable>
          </View>
        </View>
      </View>
    ) : null;

  // Header rendered inside FlatList so title, search bar, and All/Films/Series scroll smoothly with the page
  const scrollableHeader = (
    <View style={styles.scrollableHeaderWrap}>
      <View style={styles.headerBlock}>
        <View style={styles.titleRow}>
          <Text selectable={false} style={styles.heading}>
            Discover
          </Text>
        </View>

        {/* Search Input */}
        <View style={styles.searchBar}>
          <SearchIcon size={17} color={GalleryPalette.stone} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="What do you feel like watching?"
            placeholderTextColor={GalleryPalette.muted}
            returnKeyType="search"
            autoCorrect={false}
            style={styles.searchInput}
          />
          {query.length > 0 ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <CloseIcon size={15} color={GalleryPalette.stone} />
            </Pressable>
          ) : null}
        </View>

        {/* Minimal Underline Category Tabs (All / Films / Series) — no category bubbles */}
        <View style={styles.typeRow}>
          {TYPE_FILTERS.map((tab) => {
            const active = mediaType === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => {
                  triggerHaptic('tap');
                  if (active) {
                    scrollToTop(true);
                  } else {
                    setMediaType(tab.key);
                  }
                }}
                style={styles.typeTabBtn}
              >
                <Text selectable={false} style={[styles.typeText, active && styles.typeTextActive]}>
                  {tab.label}
                </Text>
                {active ? <View style={styles.typeUnderline} /> : null}
              </Pressable>
            );
          })}
        </View>
      </View>

      {!isBrowseMode ? (
        <View style={styles.filteredHeader}>
          {genre !== 'All' && !trimmedQuery ? (
            <Pressable
              onPress={() => handleSelectGenre('All')}
              style={({ pressed }) => [styles.backBrowsePill, pressed && { opacity: 0.78 }]}
            >
              <BackArrowIcon size={14} color={GalleryPalette.ivory} />
              <Text selectable={false} style={styles.backBrowseText}>
                All Discover Mixes
              </Text>
            </Pressable>
          ) : null}
          <View style={styles.browseHeaderRow}>
            <Text selectable={false} style={styles.browseLabel}>
              {trimmedQuery ? `Results for "${trimmedQuery}"` : activeShelfTitle}
            </Text>
            <Text selectable={false} style={styles.browseSubTag}>
              {items.length} {items.length === 1 ? 'TITLE' : 'TITLES'}
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );

  const listBodyFallback = isLoading ? (
    <View style={styles.centered}>
      <ActivityIndicator size="large" color={GalleryPalette.ivory} />
    </View>
  ) : errorMsg && !isOffline ? (
    <View style={styles.centered}>
      <Text selectable={false} style={styles.errorText}>
        {errorMsg}
      </Text>
    </View>
  ) : errorMsg ? (
    <View style={styles.centered}>
      <ActivityIndicator size="large" color={GalleryPalette.ivory} />
    </View>
  ) : isBrowseMode ? (
    <View style={styles.browseContent}>
      <SpotifyCategoryGrid
        shelvesData={shelvesData}
        onSelectGenre={handleSelectGenre}
      />

      <View style={styles.browseDeckWrap}>{spotlightDeck}</View>

      <DiscoverShelfRow
        title="Popular Right Now"
        tag="TRENDING MIX"
        items={items}
      />

      {SPOTIFY_SHELVES.map((shelf) => (
        <DiscoverShelfRow
          key={shelf.genre}
          title={shelf.title}
          tag={shelf.tag}
          items={shelvesData[shelf.genre] || []}
          onSeeAll={() => handleSelectGenre(shelf.genre)}
        />
      ))}
    </View>
  ) : (
    <View style={styles.centered}>
      <Text selectable={false} style={styles.emptyText}>
        No titles found for this filter.
      </Text>
    </View>
  );

  const showGridItems = !isLoading && !errorMsg && !isBrowseMode;

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View pointerEvents="none" style={styles.ambientGlow} />

      <FlatList
        ref={flatListRef}
        data={showGridItems ? items : []}
        keyExtractor={(item) => item.id}
        numColumns={2}
        ListHeaderComponent={scrollableHeader}
        ListEmptyComponent={listBodyFallback}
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
          styles.mainScrollContent,
          { paddingBottom: insets.bottom + FLOATING_BAR_CLEARANCE },
        ]}
        ListFooterComponent={
          showGridItems && hasMore && !trimmedQuery ? (
            <View style={styles.footer}>
              {isLoadingMore ? (
                <ActivityIndicator color={GalleryPalette.ivory} />
              ) : (
                <GoldButton label="Load More" onPress={handleLoadMore} />
              )}
            </View>
          ) : undefined
        }
        renderItem={({ item }) => <MediaCard media={item} variant="gallery" />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: GalleryPalette.canvas,
  },
  ambientGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 190,
    experimental_backgroundImage:
      'linear-gradient(180deg, rgba(245, 242, 235, 0.055) 0%, rgba(16, 16, 18, 0) 100%)',
  },
  mainScrollContent: {
    gap: 14,
  },
  scrollableHeaderWrap: {
    gap: 12,
  },
  headerBlock: {
    paddingTop: 12,
    paddingBottom: 8,
    gap: 11,
    borderBottomWidth: 1,
    borderBottomColor: GalleryPalette.border,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  heading: {
    color: GalleryPalette.ivory,
    fontFamily: Fonts?.serif,
    fontSize: 27,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  searchBar: {
    marginHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 42,
    borderRadius: 14,
    backgroundColor: GalleryPalette.card,
    borderWidth: 1,
    borderColor: GalleryPalette.borderStrong,
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    color: GalleryPalette.ivory,
    fontSize: 14,
    paddingVertical: 0,
  },
  typeRow: {
    flexDirection: 'row',
    gap: 22,
    paddingHorizontal: 16,
    paddingTop: 2,
  },
  typeTabBtn: {
    alignItems: 'center',
    paddingBottom: 6,
    position: 'relative',
  },
  typeText: {
    color: GalleryPalette.muted,
    fontSize: 13.5,
    fontWeight: '600',
  },
  typeTextActive: {
    color: GalleryPalette.ivory,
    fontWeight: '700',
  },
  typeUnderline: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 1.5,
    borderRadius: 1,
    backgroundColor: GalleryPalette.ivory,
  },
  browseContent: {
    paddingTop: 6,
    gap: 24,
  },
  browseDeckWrap: {
    paddingHorizontal: 16,
  },
  spotlightSection: {
    gap: 12,
  },
  spotlightHeaderRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  spotlightCardShell: {
    borderRadius: 24,
    paddingTop: 18,
    paddingBottom: 14,
    paddingHorizontal: 12,
    backgroundColor: '#151518',
    borderWidth: 1,
    borderColor: GalleryPalette.border,
    overflow: 'hidden',
    gap: 14,
  },
  spotlightAura: {
    ...StyleSheet.absoluteFill,
    experimental_backgroundImage:
      'linear-gradient(155deg, rgba(245, 242, 235, 0.06) 0%, rgba(16, 16, 18, 0.02) 60%, rgba(245, 242, 235, 0.03) 100%)',
  },
  deckStage: {
    height: 224,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideDeckCard: {
    position: 'absolute',
    width: 136,
    aspectRatio: 2 / 3,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
    overflow: 'hidden',
    backgroundColor: GalleryPalette.card,
    borderWidth: 1,
    borderColor: GalleryPalette.border,
  },
  leftDeckCard: {
    transform: [{ translateX: -68 }, { rotate: '-8deg' }, { scale: 0.88 }],
    zIndex: 1,
  },
  rightDeckCard: {
    transform: [{ translateX: 68 }, { rotate: '8deg' }, { scale: 0.88 }],
    zIndex: 1,
  },
  sideDim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(16, 16, 18, 0.42)',
  },
  centerDeckCard: {
    width: 150,
    aspectRatio: 2 / 3,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
    overflow: 'hidden',
    backgroundColor: GalleryPalette.cardElevated,
    borderWidth: 1.5,
    borderColor: GalleryPalette.borderStrong,
    zIndex: 3,
    elevation: 10,
  },
  deckImg: {
    width: '100%',
    height: '100%',
  },
  centerCardScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '38%',
    experimental_backgroundImage:
      'linear-gradient(180deg, rgba(16,16,18,0) 0%, rgba(16,16,18,0.86) 100%)',
  },
  centerScorePill: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(16, 16, 18, 0.82)',
    borderWidth: 1,
    borderColor: GalleryPalette.borderStrong,
  },
  centerScoreText: {
    color: GalleryPalette.ivory,
    fontSize: 10,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  centerCornerActions: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    flexDirection: 'row',
    gap: 6,
  },
  centerQuickBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(245, 242, 235, 0.18)',
    borderWidth: 1,
    borderColor: GalleryPalette.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spotlightFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  deckNavBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: GalleryPalette.highlight,
    borderWidth: 1,
    borderColor: GalleryPalette.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spotlightMeta: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  spotlightTitle: {
    color: GalleryPalette.ivory,
    fontFamily: Fonts?.serif,
    fontSize: 16.5,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  spotlightSub: {
    color: GalleryPalette.stone,
    fontSize: 11.5,
    fontWeight: '600',
  },
  filteredHeader: {
    paddingHorizontal: 16,
    gap: 10,
    marginBottom: 2,
  },
  backBrowsePill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  backBrowseText: {
    color: GalleryPalette.ivory,
    fontSize: 12,
    fontWeight: '700',
  },
  browseHeaderRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  browseLabel: {
    color: GalleryPalette.ivory,
    fontFamily: Fonts?.serif,
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  browseSubTag: {
    color: GalleryPalette.muted,
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
  columnWrapper: {
    paddingHorizontal: 16,
    gap: 12,
  },
  footer: {
    paddingTop: 10,
    paddingBottom: 8,
    alignItems: 'center',
  },
  centered: {
    paddingVertical: 64,
    paddingHorizontal: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    color: GalleryPalette.stone,
    fontSize: 14,
  },
  errorText: {
    color: Palette.coral,
    fontSize: 13,
    textAlign: 'center',
  },
});
