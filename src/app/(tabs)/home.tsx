import { useRouter, type Href } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Reanimated, {
  Extrapolation,
  interpolate,
  interpolateColor,
  type SharedValue,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FilmingTicketCard } from '@/components/FilmingTicketCard';
import { GoldButton } from '@/components/GoldButton';
import { AppIcon, SearchIcon } from '@/components/Icons';
import { MediaCard } from '@/components/MediaCard';
import { SignInGateCard } from '@/components/SignInGateCard';
import { SpringPressable } from '@/components/SpringPressable';
import {
  FestivalPalette,
  FLOATING_BAR_CLEARANCE,
  Fonts,
  GalleryPalette,
  Palette,
} from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useCinePulse } from '@/context/CinePulseContext';
import { useOnTabRepress } from '@/hooks/useOnTabRepress';
import { fetchTrendingFeed } from '@/lib/api';
import { useNetworkStatus } from '@/lib/network';
import { loadFeedCache, saveFeedCache } from '@/lib/storage';
import type { Media } from '@/types/media';

const HORIZONTAL_PADDING = 16;
const FEATURED_GAP = 16;
const CAROUSEL_GAP = 12;
const FEATURED_LOOP_COPIES = 5;

interface FeaturedLoopItem {
  key: string;
  media: Media;
  rank: number;
}

const FeaturedSeparator = () => <View style={{ width: FEATURED_GAP }} />;
const CarouselSeparator = () => <View style={{ width: CAROUSEL_GAP }} />;

function getPosterAuraColor(media: Media, index: number): string {
  const primaryGenre = (media.genres?.[0] || '').toLowerCase();
  if (primaryGenre.includes('science') || primaryGenre.includes('mystery')) {
    return 'rgba(64, 184, 214, 0.20)';
  }
  if (primaryGenre.includes('action') || primaryGenre.includes('adventure')) {
    return 'rgba(244, 160, 113, 0.22)';
  }
  if (primaryGenre.includes('thriller') || primaryGenre.includes('crime') || primaryGenre.includes('horror')) {
    return 'rgba(224, 114, 114, 0.20)';
  }
  if (primaryGenre.includes('animation') || primaryGenre.includes('fantasy') || primaryGenre.includes('comedy')) {
    return 'rgba(201, 242, 107, 0.16)';
  }
  const fallbackPalette = [
    'rgba(224, 178, 102, 0.18)',
    'rgba(64, 184, 214, 0.18)',
    'rgba(244, 160, 113, 0.18)',
    'rgba(201, 242, 107, 0.15)',
  ];
  return fallbackPalette[index % fallbackPalette.length];
}

interface FeaturedCarouselCardProps {
  item: FeaturedLoopItem;
  index: number;
  width: number;
  stride: number;
  scrollX: SharedValue<number>;
}

const FeaturedCarouselCard = React.memo(function FeaturedCarouselCard({
  item,
  index,
  width,
  stride,
  scrollX,
}: FeaturedCarouselCardProps) {
  const animatedStyle = useAnimatedStyle(() => {
    const center = index * stride;
    const dist = stride > 0 ? Math.abs(scrollX.value - center) / stride : 0;
    const scale = interpolate(dist, [0, 1, 2], [1, 0.91, 0.87], Extrapolation.CLAMP);
    const opacity = interpolate(dist, [0, 1, 2], [1, 0.72, 0.56], Extrapolation.CLAMP);
    return {
      transform: [{ scale }],
      opacity,
    };
  });

  return (
    <Reanimated.View style={animatedStyle}>
      <MediaCard
        media={item.media}
        width={width}
        rank={item.rank}
        variant="festival"
        centeredMeta
      />
    </Reanimated.View>
  );
});

interface PosterReactiveGlowProps {
  scrollX: SharedValue<number>;
  inputRange: number[];
  colors: string[];
}

function PosterReactiveGlow({ scrollX, inputRange, colors }: PosterReactiveGlowProps) {
  const glowStyle = useAnimatedStyle(() => {
    if (inputRange.length < 2) {
      return { backgroundColor: colors[0] || FestivalPalette.bronzeGlow };
    }
    return {
      backgroundColor: interpolateColor(scrollX.value, inputRange, colors),
    };
  });

  return (
    <View pointerEvents="none" style={styles.ambientHeaderGlow}>
      <Reanimated.View style={[styles.reactiveGlowTint, glowStyle]} />
      <View style={styles.reactiveGlowFade} />
    </View>
  );
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { isSignedIn, profile, openAuthModal } = useAuth();
  const { entries, openSearch, markHomeReady } = useCinePulse();
  const mainListRef = useRef<FlatList<Media>>(null);

  useOnTabRepress(() => {
    mainListRef.current?.scrollToOffset({ offset: 0, animated: true });
  });

  const [popularMovies, setPopularMovies] = useState<Media[]>([]);
  const [popularShows, setPopularShows] = useState<Media[]>([]);
  const [recentMovies, setRecentMovies] = useState<Media[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const featuredCardWidth = useMemo(() => Math.min(238, Math.round(width * 0.62)), [width]);
  const featuredSidePadding = useMemo(
    () => Math.max(16, Math.round((width - featuredCardWidth) / 2)),
    [width, featuredCardWidth]
  );
  const featuredStride = featuredCardWidth + FEATURED_GAP;

  const carouselCardWidth = useMemo(() => Math.min(136, Math.round(width * 0.34)), [width]);
  const carouselStride = carouselCardWidth + CAROUSEL_GAP;

  const getFeaturedItemLayout = useCallback(
    (_data: ArrayLike<FeaturedLoopItem> | null | undefined, index: number) => ({
      length: featuredCardWidth,
      offset: featuredStride * index,
      index,
    }),
    [featuredCardWidth, featuredStride]
  );

  const getCarouselItemLayout = useCallback(
    (_data: ArrayLike<Media> | null | undefined, index: number) => ({
      length: carouselCardWidth,
      offset: carouselStride * index,
      index,
    }),
    [carouselCardWidth, carouselStride]
  );

  const loadFeeds = useCallback(async (signal?: AbortSignal) => {
    const [moviesRes, showsRes, recentRes] = await Promise.allSettled([
      fetchTrendingFeed('movie', 'popular', signal),
      fetchTrendingFeed('tv', 'trending', signal),
      fetchTrendingFeed('movie', 'recent', signal),
    ]);

    if (signal?.aborted) return;

    const movies =
      moviesRes.status === 'fulfilled'
        ? moviesRes.value.filter((m) => m.media_type === 'movie').slice(0, 10)
        : [];
    const shows =
      showsRes.status === 'fulfilled'
        ? showsRes.value.filter((m) => m.media_type === 'tv').slice(0, 14)
        : [];
    const recent =
      recentRes.status === 'fulfilled'
        ? recentRes.value.filter((m) => m.media_type === 'movie').slice(0, 12)
        : [];

    if (movies.length > 0 || shows.length > 0 || recent.length > 0) {
      if (movies.length > 0) setPopularMovies(movies);
      if (shows.length > 0) setPopularShows(shows);
      if (recent.length > 0) setRecentMovies(recent);

      saveFeedCache({
        popularMovies: movies,
        popularShows: shows,
        recentMovies: recent,
        cachedAt: Date.now(),
      });
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let mounted = true;

    (async () => {
      const cached = await loadFeedCache();
      if (mounted && cached) {
        if (cached.popularMovies.length > 0) setPopularMovies(cached.popularMovies);
        if (cached.popularShows.length > 0) setPopularShows(cached.popularShows);
        if (cached.recentMovies.length > 0) setRecentMovies(cached.recentMovies);
        setIsLoading(false);
        markHomeReady();
      }

      await loadFeeds(controller.signal);
      if (mounted) {
        setIsLoading(false);
        markHomeReady();
      }
    })();

    return () => {
      mounted = false;
      controller.abort();
    };
  }, [loadFeeds, markHomeReady]);

  const { reconnectTick } = useNetworkStatus();

  useEffect(() => {
    if (reconnectTick === 0) return;
    const controller = new AbortController();
    void loadFeeds(controller.signal);
    return () => controller.abort();
  }, [reconnectTick, loadFeeds]);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await loadFeeds();
    setIsRefreshing(false);
  }, [loadFeeds]);

  const myListStats = useMemo(() => {
    let watched = 0;
    let favorites = 0;
    for (const e of entries) {
      if (e.status === 'watchlist') continue;
      watched += 1;
      if (e.isFavorite) favorites += 1;
    }
    return { watched, favorites };
  }, [entries]);

  const myListPreview = useMemo(
    () => entries.filter((e) => e.status !== 'watchlist').slice(0, 8),
    [entries]
  );

  const topTenMovies = useMemo(() => popularMovies.slice(0, 10), [popularMovies]);
  const topTenCount = topTenMovies.length;
  const shouldLoopFeatured = topTenCount > 1;
  const featuredMiddleStartIndex = shouldLoopFeatured ? topTenCount * 2 : 0;

  const loopedTopTen = useMemo<FeaturedLoopItem[]>(() => {
    if (!shouldLoopFeatured) {
      return topTenMovies.map((media, idx) => ({
        key: `0-${media.id}`,
        media,
        rank: idx + 1,
      }));
    }
    const items: FeaturedLoopItem[] = [];
    for (let copy = 0; copy < FEATURED_LOOP_COPIES; copy += 1) {
      for (let i = 0; i < topTenMovies.length; i += 1) {
        const media = topTenMovies[i];
        items.push({
          key: `${copy}-${media.id}`,
          media,
          rank: i + 1,
        });
      }
    }
    return items;
  }, [shouldLoopFeatured, topTenMovies]);

  const featuredScrollX = useSharedValue(featuredMiddleStartIndex * featuredStride);

  useEffect(() => {
    featuredScrollX.value = featuredMiddleStartIndex * featuredStride;
  }, [featuredMiddleStartIndex, featuredStride, featuredScrollX]);

  const featuredScrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      featuredScrollX.value = event.contentOffset.x;
    },
  });

  const auraInputRange = useMemo(
    () => loopedTopTen.map((_, idx) => idx * featuredStride),
    [loopedTopTen, featuredStride]
  );

  const auraColors = useMemo(
    () => loopedTopTen.map((it, idx) => getPosterAuraColor(it.media, idx)),
    [loopedTopTen]
  );

  const featuredListRef = useRef<FlatList | null>(null);
  const recenterTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearFeaturedRecenterTimer = useCallback(() => {
    if (recenterTimerRef.current) {
      clearTimeout(recenterTimerRef.current);
      recenterTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearFeaturedRecenterTimer, [clearFeaturedRecenterTimer]);

  const recenterFeaturedIfNeeded = useCallback(
    (offsetX: number) => {
      if (!shouldLoopFeatured || featuredStride <= 0) return;
      const rawIndex = Math.round(offsetX / featuredStride);
      if (rawIndex < topTenCount || rawIndex >= topTenCount * 3) {
        const wrapped = ((rawIndex % topTenCount) + topTenCount) % topTenCount;
        const targetIndex = featuredMiddleStartIndex + wrapped;
        const subOffset = offsetX - rawIndex * featuredStride;
        const nextOffset = targetIndex * featuredStride + subOffset;
        featuredScrollX.value = nextOffset;
        featuredListRef.current?.scrollToOffset({
          offset: nextOffset,
          animated: false,
        });
      }
    },
    [featuredMiddleStartIndex, featuredScrollX, featuredStride, shouldLoopFeatured, topTenCount]
  );

  const handleFeaturedMomentumEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      clearFeaturedRecenterTimer();
      recenterFeaturedIfNeeded(event.nativeEvent.contentOffset.x);
    },
    [clearFeaturedRecenterTimer, recenterFeaturedIfNeeded]
  );

  const handleFeaturedScrollEndDrag = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const offsetX = event.nativeEvent.contentOffset.x;
      clearFeaturedRecenterTimer();
      recenterTimerRef.current = setTimeout(() => {
        recenterFeaturedIfNeeded(offsetX);
      }, 90);
    },
    [clearFeaturedRecenterTimer, recenterFeaturedIfNeeded]
  );

  const renderFeaturedMovieCard = useCallback(
    ({ item, index }: { item: FeaturedLoopItem; index: number }) => (
      <FeaturedCarouselCard
        item={item}
        index={index}
        width={featuredCardWidth}
        stride={featuredStride}
        scrollX={featuredScrollX}
      />
    ),
    [featuredCardWidth, featuredScrollX, featuredStride]
  );

  const renderCarouselCard = useCallback(
    ({ item }: { item: Media }) => (
      <MediaCard media={item} width={carouselCardWidth} variant="festival" />
    ),
    [carouselCardWidth]
  );

  const renderRecentGridCard = useCallback(
    ({ item }: { item: Media }) => <MediaCard media={item} variant="festival" />,
    []
  );

  const listHeader = (
    <View style={styles.headerSections}>
      {isLoading && popularMovies.length === 0 ? (
        <View style={styles.loadingBlock}>
          <ActivityIndicator size="large" color={FestivalPalette.lime} />
          <Text selectable={false} style={styles.loadingText}>
            Loading cinema feeds...
          </Text>
        </View>
      ) : null}

      {/* 1. Popular Movies (Top 10 infinite loop with center-focus depth) */}
      {topTenCount > 0 && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleGroup}>
              <View style={[styles.sectionAccentBar, { backgroundColor: FestivalPalette.lime }]} />
              <Text selectable={false} style={styles.sectionTitle}>
                Popular Movies
              </Text>
            </View>
          </View>
          <Reanimated.FlatList
            key={`featured-${topTenCount}`}
            ref={featuredListRef}
            data={loopedTopTen}
            horizontal
            keyExtractor={(item) => item.key}
            renderItem={renderFeaturedMovieCard}
            getItemLayout={getFeaturedItemLayout}
            initialScrollIndex={featuredMiddleStartIndex}
            snapToInterval={featuredStride}
            snapToAlignment="start"
            decelerationRate="fast"
            showsHorizontalScrollIndicator={false}
            removeClippedSubviews={false}
            initialNumToRender={5}
            maxToRenderPerBatch={5}
            windowSize={5}
            onScroll={featuredScrollHandler}
            scrollEventThrottle={16}
            onScrollBeginDrag={clearFeaturedRecenterTimer}
            onMomentumScrollBegin={clearFeaturedRecenterTimer}
            onScrollEndDrag={handleFeaturedScrollEndDrag}
            onMomentumScrollEnd={handleFeaturedMomentumEnd}
            contentContainerStyle={{ paddingHorizontal: featuredSidePadding }}
            ItemSeparatorComponent={FeaturedSeparator}
          />
        </View>
      )}

      {/* 2. Recently Popular Shows (TV series only, horizontal carousel) */}
      {popularShows.length > 0 && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.editorialHeaderBlock}>
              <Text selectable={false} style={styles.sectionEyebrow}>
                TELEVISION
              </Text>
              <Text selectable={false} style={styles.sectionEditorialTitle}>
                Recently Popular Shows
              </Text>
            </View>
            <View style={styles.sectionChip}>
              <Text selectable={false} style={styles.sectionChipText}>
                Series
              </Text>
            </View>
          </View>
          <FlatList
            data={popularShows}
            horizontal
            keyExtractor={(item) => item.id}
            renderItem={renderCarouselCard}
            getItemLayout={getCarouselItemLayout}
            snapToInterval={carouselStride}
            decelerationRate="fast"
            showsHorizontalScrollIndicator={false}
            removeClippedSubviews={Platform.OS === 'android'}
            initialNumToRender={4}
            maxToRenderPerBatch={4}
            windowSize={3}
            contentContainerStyle={styles.carouselList}
            ItemSeparatorComponent={CarouselSeparator}
          />
        </View>
      )}

      {/* 3. Recently Released Movies header */}
      {recentMovies.length > 0 && (
        <View style={[styles.sectionHeader, styles.recentHeader]}>
          <View style={styles.editorialHeaderBlock}>
            <Text selectable={false} style={styles.sectionEyebrow}>
              NEW RELEASES
            </Text>
            <Text selectable={false} style={styles.sectionEditorialTitle}>
              Recently Released Movies
            </Text>
          </View>
          <Pressable onPress={() => router.push('/discover')} hitSlop={8}>
            <Text selectable={false} style={styles.sectionLink}>
              See All ↗
            </Text>
          </Pressable>
        </View>
      )}
    </View>
  );

  const listFooter = (
    <View style={styles.footerSection}>
      {/* 4. My List */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <View style={styles.editorialHeaderBlock}>
            <Text selectable={false} style={styles.sectionEyebrow}>
              YOUR ARCHIVE
            </Text>
            <Text selectable={false} style={styles.sectionEditorialTitle}>
              My List
            </Text>
          </View>
          <Pressable onPress={() => router.push('/my-list')} hitSlop={8}>
            <Text selectable={false} style={styles.sectionLink}>
              Open My List ↗
            </Text>
          </Pressable>
        </View>

        {!isSignedIn ? (
          <View style={{ paddingHorizontal: HORIZONTAL_PADDING }}>
            <SignInGateCard
              compact
              title="Sign in to track your movies"
              subtitle="Browse freely anytime. Create an account to rate, log, build lists, and connect with friends."
              reason="Sign in to save your movies, TV shows, and lists."
            />
          </View>
        ) : (
          <>
            {myListPreview.length > 0 && (
              <View style={styles.statsRow}>
                <View style={styles.statPill}>
                  <Text selectable={false} style={styles.statNum}>
                    {myListStats.watched}
                  </Text>
                  <Text selectable={false} style={styles.statLabel}>
                    Logged
                  </Text>
                </View>
                <View style={styles.statPill}>
                  <Text selectable={false} style={[styles.statNum, { color: Palette.coral }]}>
                    {myListStats.favorites}
                  </Text>
                  <Text selectable={false} style={styles.statLabel}>
                    Favorites
                  </Text>
                </View>
              </View>
            )}

            {myListPreview.length > 0 ? (
              <FlatList
                data={myListPreview}
                horizontal
                keyExtractor={(item) => item.mediaId}
                showsHorizontalScrollIndicator={false}
                removeClippedSubviews={Platform.OS === 'android'}
                initialNumToRender={4}
                maxToRenderPerBatch={4}
                windowSize={3}
                contentContainerStyle={styles.carouselList}
                ItemSeparatorComponent={CarouselSeparator}
                renderItem={({ item }) => (
                  <MediaCard media={item.media} width={carouselCardWidth} />
                )}
              />
            ) : (
              <View style={{ gap: 14 }}>
                <FilmingTicketCard
                  variant="obsidian"
                  interactive
                  title="Admit One"
                  subtitle="Seat open for your first log"
                  topRightText="REEL 01"
                  bottomLeftText="MY LIST"
                  bottomRightText="0 LOGGED"
                  onPress={() => router.push('/discover')}
                />
                <GoldButton
                  label="Discover"
                  icon="explore"
                  compact
                  onPress={() => router.push('/discover')}
                  style={{ alignSelf: 'center', minWidth: 164 }}
                />
              </View>
            )}
          </>
        )}
      </View>
    </View>
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <PosterReactiveGlow
        scrollX={featuredScrollX}
        inputRange={auraInputRange}
        colors={auraColors}
      />

      {/* Top Bar */}
      <View style={styles.topBar}>
        <View style={styles.brandGroup}>
          <Text selectable={false} style={styles.brandWordmark}>
            <Text style={styles.brandWordmarkLead}>Film</Text>
            <Text style={styles.brandWordmarkTail}>Flex</Text>
          </Text>
        </View>

        <View style={styles.topActionsRow}>
          <SpringPressable
            onPress={openSearch}
            accessibilityRole="button"
            accessibilityLabel="Search movies and TV shows"
            hitSlop={8}
            style={styles.topIconBtn}
          >
            <SearchIcon size={16} color={Palette.glassInk} />
          </SpringPressable>

          <SpringPressable
            onPress={() =>
              isSignedIn
                ? router.push('/profile' as Href)
                : openAuthModal('Sign in to access your profile, lists, and friends.')
            }
            accessibilityRole="button"
            accessibilityLabel="Profile or sign in"
            hitSlop={8}
            style={styles.searchPill}
          >
            <AppIcon name="person" size={15} color={Palette.glassInk} />
            <Text selectable={false} numberOfLines={1} style={styles.searchPillText}>
              {isSignedIn ? (profile?.username ? `@${profile.username}` : 'Profile') : 'Sign In'}
            </Text>
          </SpringPressable>
        </View>
      </View>

      <FlatList
        ref={mainListRef}
        data={recentMovies}
        keyExtractor={(item) => item.id}
        numColumns={2}
        renderItem={renderRecentGridCard}
        ListHeaderComponent={listHeader}
        ListFooterComponent={listFooter}
        showsVerticalScrollIndicator={false}
        removeClippedSubviews={Platform.OS === 'android'}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={5}
        updateCellsBatchingPeriod={40}
        columnWrapperStyle={styles.gridColumnWrapper}
        contentContainerStyle={[
          styles.mainListContent,
          { paddingBottom: insets.bottom + FLOATING_BAR_CLEARANCE },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={Palette.goldLight}
            colors={[Palette.goldLight]}
            progressBackgroundColor={Palette.card}
          />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: FestivalPalette.canvas,
  },
  ambientHeaderGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 280,
    overflow: 'hidden',
  },
  reactiveGlowTint: {
    ...StyleSheet.absoluteFill,
  },
  reactiveGlowFade: {
    ...StyleSheet.absoluteFill,
    experimental_backgroundImage:
      'linear-gradient(180deg, rgba(9, 17, 20, 0.15) 0%, rgba(9, 17, 20, 0.65) 58%, rgba(9, 17, 20, 1) 100%)',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: HORIZONTAL_PADDING,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: FestivalPalette.border,
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandWordmark: {
    fontFamily: Fonts?.serif,
    fontSize: 25,
    lineHeight: 29,
    letterSpacing: -0.6,
    color: GalleryPalette.ivory,
  },
  brandWordmarkLead: {
    fontFamily: Fonts?.serif,
    fontWeight: '400',
    color: GalleryPalette.ivory,
  },
  brandWordmarkTail: {
    fontFamily: Fonts?.serif,
    fontWeight: '700',
    color: Palette.goldLight,
  },
  topActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  topIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#0E131B',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    height: 36,
    maxWidth: 132,
    borderRadius: 999,
    backgroundColor: '#0E131B',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  searchPillText: {
    color: Palette.glassInk,
    fontSize: 12,
    fontWeight: '700',
  },
  mainListContent: {
    paddingTop: 18,
  },
  headerSections: {
    gap: 26,
    marginBottom: 14,
  },
  footerSection: {
    marginTop: 26,
  },
  gridColumnWrapper: {
    paddingHorizontal: HORIZONTAL_PADDING,
    gap: 12,
    marginBottom: 14,
  },
  loadingBlock: {
    paddingVertical: 48,
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    color: Palette.textSecondary,
    fontSize: 13,
  },
  section: {
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: HORIZONTAL_PADDING,
  },
  sectionTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionAccentBar: {
    width: 3.5,
    height: 16,
    borderRadius: 2,
    backgroundColor: Palette.goldLight,
  },
  recentHeader: {
    marginTop: 2,
  },
  sectionTitle: {
    color: Palette.textPrimary,
    fontSize: 17.5,
    fontWeight: '800',
    letterSpacing: -0.25,
  },
  editorialHeaderBlock: {
    gap: 2,
    flexShrink: 1,
  },
  sectionEyebrow: {
    color: Palette.textMuted,
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  sectionEditorialTitle: {
    color: Palette.textPrimary,
    fontFamily: Fonts?.serif,
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  sectionChip: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  sectionChipText: {
    color: Palette.textSecondary,
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  sectionLink: {
    color: Palette.goldLight,
    fontSize: 12,
    fontWeight: '700',
  },
  carouselList: {
    paddingHorizontal: HORIZONTAL_PADDING,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: HORIZONTAL_PADDING,
  },
  statPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  statNum: {
    color: Palette.goldLight,
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    color: Palette.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  emptyMyListCard: {
    marginHorizontal: HORIZONTAL_PADDING,
    padding: 18,
    borderRadius: 20,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: 'rgba(244, 246, 250, 0.11)',
    gap: 8,
  },
  emptyTitle: {
    color: Palette.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  emptySubtitle: {
    color: Palette.textSecondary,
    fontSize: 12.5,
    lineHeight: 18,
  },
});
