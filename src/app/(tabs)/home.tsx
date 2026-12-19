import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GoldButton } from '@/components/GoldButton';
import { SearchIcon } from '@/components/Icons';
import { MediaCard } from '@/components/MediaCard';
import { FLOATING_BAR_CLEARANCE, Palette } from '@/constants/theme';
import { useCinePulse } from '@/context/CinePulseContext';
import { fetchTrendingFeed, getApiBaseUrl } from '@/lib/api';
import { loadFeedCache, saveFeedCache } from '@/lib/storage';
import type { Media } from '@/types/media';

const HORIZONTAL_PADDING = 16;
const CAROUSEL_GAP = 12;

const CarouselSeparator = () => <View style={{ width: CAROUSEL_GAP }} />;

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { entries, openSearch } = useCinePulse();

  const [popularMovies, setPopularMovies] = useState<Media[]>([]);
  const [popularShows, setPopularShows] = useState<Media[]>([]);
  const [recentMovies, setRecentMovies] = useState<Media[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const carouselCardWidth = useMemo(() => Math.min(136, Math.round(width * 0.34)), [width]);
  const carouselStride = carouselCardWidth + CAROUSEL_GAP;

  const getCarouselItemLayout = useCallback(
    (_data: ArrayLike<Media> | null | undefined, index: number) => ({
      length: carouselCardWidth,
      offset: carouselStride * index,
      index,
    }),
    [carouselCardWidth, carouselStride]
  );

  const loadFeeds = useCallback(async (signal?: AbortSignal) => {
    setApiError(null);
    const [moviesRes, showsRes, recentRes] = await Promise.allSettled([
      fetchTrendingFeed('movie', 'popular', signal),
      fetchTrendingFeed('tv', 'trending', signal),
      fetchTrendingFeed('movie', 'recent', signal),
    ]);

    if (signal?.aborted) return;

    const movies =
      moviesRes.status === 'fulfilled'
        ? moviesRes.value.filter((m) => m.media_type === 'movie').slice(0, 14)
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
    } else {
      setApiError(`Could not reach CinePulse API at ${getApiBaseUrl()}`);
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
      }

      await loadFeeds(controller.signal);
      if (mounted) {
        setIsLoading(false);
      }
    })();

    return () => {
      mounted = false;
      controller.abort();
    };
  }, [loadFeeds]);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await loadFeeds();
    setIsRefreshing(false);
  }, [loadFeeds]);

  const myListPreview = useMemo(() => entries.slice(0, 8), [entries]);

  const renderCarouselCard = useCallback(
    ({ item }: { item: Media }) => <MediaCard media={item} width={carouselCardWidth} />,
    [carouselCardWidth]
  );

  const renderRecentGridCard = useCallback(
    ({ item }: { item: Media }) => <MediaCard media={item} />,
    []
  );

  const listHeader = (
    <View style={styles.headerSections}>
      {apiError && (
        <View style={styles.errorBanner}>
          <Text selectable={false} style={styles.errorBannerTitle}>
            Backend Offline
          </Text>
          <Text selectable={false} style={styles.errorBannerText}>
            {apiError}. Start Next.js with `npx next dev -H 0.0.0.0` or set EXPO_PUBLIC_API_URL.
          </Text>
        </View>
      )}

      {isLoading && popularMovies.length === 0 ? (
        <View style={styles.loadingBlock}>
          <ActivityIndicator size="large" color={Palette.goldLight} />
          <Text selectable={false} style={styles.loadingText}>
            Loading cinema feeds...
          </Text>
        </View>
      ) : null}

      {/* 1. Popular Movies (movies only, horizontal carousel) */}
      {popularMovies.length > 0 && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text selectable={false} style={styles.sectionTitle}>
              Popular Movies
            </Text>
            <Text selectable={false} style={styles.sectionTag}>
              Films
            </Text>
          </View>
          <FlatList
            data={popularMovies}
            horizontal
            keyExtractor={(item) => item.id}
            renderItem={renderCarouselCard}
            getItemLayout={getCarouselItemLayout}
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

      {/* 2. Recently Popular Shows (TV series only, horizontal carousel) */}
      {popularShows.length > 0 && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text selectable={false} style={styles.sectionTitle}>
              Recently Popular Shows
            </Text>
            <Text selectable={false} style={styles.sectionTag}>
              Series
            </Text>
          </View>
          <FlatList
            data={popularShows}
            horizontal
            keyExtractor={(item) => item.id}
            renderItem={renderCarouselCard}
            getItemLayout={getCarouselItemLayout}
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
          <Text selectable={false} style={styles.sectionTitle}>
            Recently Released Movies
          </Text>
          <Pressable onPress={() => router.push('/discover')} hitSlop={8}>
            <Text selectable={false} style={styles.sectionLink}>
              Discover →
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
          <Text selectable={false} style={styles.sectionTitle}>
            My List
          </Text>
          <Pressable onPress={() => router.push('/my-list')} hitSlop={8}>
            <Text selectable={false} style={styles.sectionLink}>
              Open My List →
            </Text>
          </Pressable>
        </View>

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
          <View style={styles.emptyMyListCard}>
            <Text selectable={false} style={styles.emptyTitle}>
              Your personal list is empty
            </Text>
            <Text selectable={false} style={styles.emptySubtitle}>
              Tap + or press & hold any poster card to log ratings, favorites, and watchlist titles.
            </Text>
            <GoldButton
              label="Find a Title to Log"
              compact
              onPress={openSearch}
              style={{ alignSelf: 'flex-start', marginTop: 4 }}
            />
          </View>
        )}
      </View>
    </View>
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <View style={styles.brandGroup}>
          <View style={styles.brandDot} />
          <Text selectable={false} style={styles.brandTitle}>
            CinePulse
          </Text>
        </View>

        <Pressable
          onPress={openSearch}
          accessibilityRole="button"
          accessibilityLabel="Search movies and TV shows"
          hitSlop={8}
          style={({ pressed }) => [styles.searchBtn, pressed && { opacity: 0.75 }]}
        >
          <SearchIcon size={18} color={Palette.textPrimary} />
        </Pressable>
      </View>

      <FlatList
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
    backgroundColor: Palette.canvas,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: HORIZONTAL_PADDING,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Palette.goldLight,
  },
  brandTitle: {
    color: Palette.textPrimary,
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  searchBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mainListContent: {
    paddingTop: 18,
  },
  headerSections: {
    gap: 24,
    marginBottom: 12,
  },
  footerSection: {
    marginTop: 24,
  },
  gridColumnWrapper: {
    paddingHorizontal: HORIZONTAL_PADDING,
    gap: 12,
    marginBottom: 14,
  },
  errorBanner: {
    marginHorizontal: HORIZONTAL_PADDING,
    padding: 14,
    borderRadius: 16,
    backgroundColor: Palette.coralTint,
    borderWidth: 1,
    borderColor: 'rgba(224, 122, 122, 0.35)',
    gap: 4,
  },
  errorBannerTitle: {
    color: Palette.coral,
    fontSize: 13,
    fontWeight: '700',
  },
  errorBannerText: {
    color: Palette.textPrimary,
    fontSize: 12,
    lineHeight: 17,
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
  recentHeader: {
    marginTop: 2,
  },
  sectionTitle: {
    color: Palette.textPrimary,
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  sectionTag: {
    color: Palette.textMuted,
    fontSize: 11,
    fontWeight: '600',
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
  emptyMyListCard: {
    marginHorizontal: HORIZONTAL_PADDING,
    padding: 16,
    borderRadius: 18,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.border,
    gap: 8,
  },
  emptyTitle: {
    color: Palette.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  emptySubtitle: {
    color: Palette.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },
});
