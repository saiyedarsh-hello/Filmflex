import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GoldButton } from '@/components/GoldButton';
import { AppIcon, BackArrowIcon, PlusIcon, WatchlistIcon } from '@/components/Icons';
import { SpringPressable } from '@/components/SpringPressable';
import { Fonts, GalleryPalette, Palette } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useCinePulse } from '@/context/CinePulseContext';
import { fetchMediaDetails, fetchSeasonEpisodes } from '@/lib/api';
import { fetchFriendRatingsForMedia } from '@/lib/friends-api';
import { triggerHaptic } from '@/lib/haptics';
import { getMediaYear, resolveImageUrl } from '@/lib/media-utils';
import { useNetworkStatus } from '@/lib/network';
import type {
  MediaDetailsBundle,
  MediaType,
  TMDBCastMember,
  TMDBEpisode,
} from '@/types/media';
import type { FriendMediaRatingItem } from '@/types/social';

interface MediaDetailScreenProps {
  mediaType: MediaType;
  id: string;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const FRIEND_TONES = [
  { bg: '#FF6B6B', ink: '#160B0D' },
  { bg: '#FFD426', ink: '#181406' },
  { bg: '#5CE6CD', ink: '#0A1E1B' },
  { bg: '#CBB8F5', ink: '#171224' },
  { bg: '#4E8BFF', ink: '#F8FAFC' },
  { bg: '#FF9B3D', ink: '#1A1108' },
];

function friendToneForId(userId: string) {
  const hash = userId.split('').reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return FRIEND_TONES[hash % FRIEND_TONES.length];
}

function formatRuntime(minutes?: number): string {
  if (!minutes || minutes <= 0) return '';
  if (minutes < 60) return `${minutes}m`;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

export function MediaDetailScreen({ mediaType, id }: MediaDetailScreenProps) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { isSignedIn } = useAuth();
  const { entriesById, toggleWatchlist, openLogSheet, openRecommendSheet } = useCinePulse();
  const { reconnectTick } = useNetworkStatus();
  const loadedKeyRef = React.useRef<string | null>(null);

  const [details, setDetails] = useState<MediaDetailsBundle | null>(null);
  const [friendRatings, setFriendRatings] = useState<FriendMediaRatingItem[]>([]);
  const [friendRatingsModalOpen, setFriendRatingsModalOpen] = useState(false);
  const [selectedSeason, setSelectedSeason] = useState<number>(1);
  const [episodesBySeason, setEpisodesBySeason] = useState<Record<number, TMDBEpisode[]>>({});
  const [loadingSeason, setLoadingSeason] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [expandOverview, setExpandOverview] = useState(false);
  const [backdropFailed, setBackdropFailed] = useState(false);
  const watchlistScale = useSharedValue(1);

  const watchlistAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: watchlistScale.value }],
  }));

  useEffect(() => {
    const key = `${mediaType}_${id}`;
    if (loadedKeyRef.current === key && reconnectTick > 0) {
      return;
    }
    const controller = new AbortController();
    setIsLoading(true);
    setErrorMsg(null);
    setBackdropFailed(false);

    fetchMediaDetails(mediaType, id, controller.signal)
      .then((bundle) => {
        if (controller.signal.aborted) return;
        loadedKeyRef.current = key;
        setDetails(bundle);
        setEpisodesBySeason(bundle.episodesBySeason || {});
        if (bundle.seasons && bundle.seasons.length > 0) {
          setSelectedSeason(bundle.seasons[0].season_number);
        }
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError' && !controller.signal.aborted) {
          setErrorMsg('Unable to load title details.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [mediaType, id, reconnectTick]);

  const loadedMediaId = details?.media?.id;
  useEffect(() => {
    if (!isSignedIn || !loadedMediaId) {
      setFriendRatings([]);
      return;
    }
    let active = true;
    fetchFriendRatingsForMedia(loadedMediaId).then((rows) => {
      if (active) setFriendRatings(rows);
    });
    return () => {
      active = false;
    };
  }, [isSignedIn, loadedMediaId, reconnectTick]);

  const handleSelectSeason = async (seasonNum: number) => {
    setSelectedSeason(seasonNum);
    if (episodesBySeason[seasonNum]) return;

    setLoadingSeason(true);
    try {
      const eps = await fetchSeasonEpisodes(id, seasonNum);
      setEpisodesBySeason((prev) => ({ ...prev, [seasonNum]: eps }));
    } catch {
      // Keep UI responsive on episode fetch failure
    } finally {
      setLoadingSeason(false);
    }
  };

  if (isLoading) {
    return (
      <View style={[styles.centeredScreen, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={Palette.glassInk} />
        <Text selectable={false} style={styles.loadingText}>
          Loading details...
        </Text>
      </View>
    );
  }

  if (errorMsg || !details?.media) {
    return (
      <View style={[styles.centeredScreen, { paddingTop: insets.top }]}>
        <Text selectable={false} style={styles.errorTitle}>
          {errorMsg || 'Title not found'}
        </Text>
        <GoldButton label="Go Back" compact onPress={() => router.back()} />
      </View>
    );
  }

  const { media, ratings, seasons, network, showStatus } = details;
  const userEntry = entriesById[media.id];
  const isLogged = Boolean(userEntry && userEntry.status !== 'watchlist');
  const isWatchlisted = userEntry?.status === 'watchlist';

  const rawBackdropUrl = resolveImageUrl(media.backdrop_path, 'w780');
  const rawPosterLargeUrl = resolveImageUrl(media.poster_path, 'w500');
  const posterUrl = resolveImageUrl(media.poster_path, 'w342');
  const usingPosterInHero = !rawBackdropUrl || backdropFailed;
  const heroImageUrl = (!backdropFailed ? rawBackdropUrl : null) || rawPosterLargeUrl;
  const year = getMediaYear(media.release_date);
  const runtimeLabel = formatRuntime(media.runtime);
  const primaryGenre = media.genres?.[0] || (media.media_type === 'tv' ? 'Series' : 'Film');
  const cast: TMDBCastMember[] = details.item?.credits?.cast?.slice(0, 12) || [];
  const directorName =
    ratings?.director ||
    details.item?.credits?.crew?.find((c) => c.job === 'Director')?.name ||
    null;
  const currentEpisodes = episodesBySeason[selectedSeason] || [];
  const overview = media.overview?.trim() || '';
  const hasLongOverview = overview.length > 160;
  const topScore =
    ratings?.imdb?.score ??
    (media.vote_average && media.vote_average > 0 ? media.vote_average : null);

  const videos = details.item?.videos?.results || [];
  const youtubeTrailer =
    videos.find((v) => v.site === 'YouTube' && v.type === 'Trailer' && v.official) ||
    videos.find((v) => v.site === 'YouTube' && v.type === 'Trailer') ||
    videos.find((v) => v.site === 'YouTube' && v.type === 'Teaser') ||
    videos.find((v) => v.site === 'YouTube');
  const trailerUrl = youtubeTrailer
    ? `https://www.youtube.com/watch?v=${youtubeTrailer.key}`
    : `https://www.youtube.com/results?search_query=${encodeURIComponent(
        `${media.title}${year ? ` ${year}` : ''} official trailer`
      )}`;

  const handleOpenImdb = async () => {
    if (!media.imdb_id) return;
    await WebBrowser.openBrowserAsync(`https://www.imdb.com/title/${media.imdb_id}/`);
  };

  const handleOpenTrailer = async () => {
    await WebBrowser.openBrowserAsync(trailerUrl);
  };

  const handleToggleWatchlist = () => {
    triggerHaptic('confirm');
    watchlistScale.value = 0.94;
    watchlistScale.value = withSpring(1, { damping: 14, stiffness: 320 });
    toggleWatchlist(media);
  };

  return (
    <View style={styles.screen}>
      {/* Ambient top glow inspired by the F1 mockup */}
      <View pointerEvents="none" style={styles.ambientBackdropGlow} />

      {/* Top Floating Glass Bar */}
      <View style={[styles.topNavRow, { paddingTop: Math.max(insets.top, 12) + 4 }]}>
        <SpringPressable
          onPress={() => router.back()}
          hitSlop={10}
          style={styles.backPill}
        >
          <BackArrowIcon size={15} color={Palette.glassInk} />
          <Text selectable={false} style={styles.backPillText}>
            Back
          </Text>
        </SpringPressable>

        <View style={styles.topPillsRight}>
          <View style={styles.metaPill}>
            <Text selectable={false} style={styles.metaPillText}>
              {primaryGenre}
            </Text>
          </View>
          {runtimeLabel ? (
            <View style={styles.metaPill}>
              <Text selectable={false} style={styles.metaPillText}>
                {runtimeLabel}
              </Text>
            </View>
          ) : null}
          {topScore ? (
            <View style={styles.metaScorePill}>
              <AppIcon name="star" size={11} color={Palette.goldLight} />
              <Text selectable={false} style={styles.metaScoreText}>
                {topScore.toFixed(1)}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollBody,
          { paddingBottom: Math.max(insets.bottom, 20) + 28 },
        ]}
      >
        {/* Clean Framed Landscape Hero Card with Trailer & Poster Fallback */}
        <Animated.View entering={FadeIn.duration(220)} style={styles.heroFrame}>
          {heroImageUrl ? (
            usingPosterInHero ? (
              <>
                <Image
                  source={{ uri: heroImageUrl }}
                  recyclingKey={`${media.id}-hero-blur`}
                  style={styles.heroBlurredBg}
                  contentFit="cover"
                  blurRadius={18}
                  cachePolicy="memory-disk"
                />
                <View pointerEvents="none" style={styles.heroPosterTint} />
                <Image
                  source={{ uri: heroImageUrl }}
                  recyclingKey={`${media.id}-hero-poster`}
                  style={styles.heroCenteredPoster}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                />
              </>
            ) : (
              <Image
                source={{ uri: heroImageUrl }}
                recyclingKey={`${media.id}-hero`}
                style={styles.backdropImg}
                contentFit="cover"
                cachePolicy="memory-disk"
                onError={() => setBackdropFailed(true)}
              />
            )
          ) : (
            <View style={styles.backdropEmpty} />
          )}
          <View pointerEvents="none" style={styles.heroScrim} />

          {/* Bottom Hero Glass Bar: Trailer on Left, Watchlist & Log on Right */}
          <View style={styles.heroBottomBar}>
            <SpringPressable
              onPress={handleOpenTrailer}
              hitSlop={6}
              style={styles.heroTrailerPill}
            >
              <AppIcon name="play" size={14} color={Palette.goldLight} />
              <Text selectable={false} style={styles.heroGlassActionText}>
                Watch Trailer
              </Text>
            </SpringPressable>

            <View style={styles.heroCornerActions}>
              <SpringPressable
                onPress={() => {
                  triggerHaptic('tap');
                  openRecommendSheet(media);
                }}
                hitSlop={6}
                style={styles.heroGlassIconBtn}
              >
                <AppIcon name="send" size={16} color={Palette.glassInk} />
              </SpringPressable>

              <Animated.View style={watchlistAnimStyle}>
                <SpringPressable
                  onPress={handleToggleWatchlist}
                  hitSlop={6}
                  style={[
                    styles.heroGlassIconBtn,
                    isWatchlisted && styles.heroGlassBtnActive,
                  ]}
                >
                  <WatchlistIcon
                    size={17}
                    color={isWatchlisted ? Palette.blue : Palette.glassInk}
                    filled={isWatchlisted}
                  />
                </SpringPressable>
              </Animated.View>

              <SpringPressable
                onPress={() => {
                  triggerHaptic('tap');
                  openLogSheet(media);
                }}
                hitSlop={6}
                style={[
                  styles.heroGlassActionPill,
                  isLogged && styles.heroGlassLoggedPill,
                ]}
              >
                {isLogged ? (
                  <>
                    <AppIcon
                      name={userEntry?.rating ? 'star' : 'check'}
                      size={13}
                      color={Palette.sage}
                    />
                    <Text selectable={false} style={styles.heroGlassActionText}>
                      {userEntry?.rating
                        ? (userEntry.rating / 2).toFixed(1)
                        : 'Logged'}
                    </Text>
                  </>
                ) : (
                  <>
                    <PlusIcon size={14} color={Palette.glassInk} />
                    <Text selectable={false} style={styles.heroGlassActionText}>
                      Log
                    </Text>
                  </>
                )}
              </SpringPressable>
            </View>
          </View>
        </Animated.View>

        {/* Bold Editorial Title + Compact Poster & Director Row */}
        <Animated.View
          entering={FadeInDown.delay(40).duration(220)}
          style={styles.identityBlock}
        >
          <View style={styles.titleRow}>
            {posterUrl ? (
              <View style={styles.miniPoster}>
                <Image
                  source={{ uri: posterUrl }}
                  recyclingKey={media.id}
                  style={styles.miniPosterImg}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                />
              </View>
            ) : null}

            <View style={styles.titleMeta}>
              <Text selectable={false} style={styles.title}>
                {media.title}
              </Text>
              <View style={styles.subMetaRow}>
                {year ? (
                  <Text selectable={false} style={styles.subMetaText}>
                    {year}
                  </Text>
                ) : null}
                {directorName ? (
                  <Text selectable={false} numberOfLines={1} style={styles.subMetaText}>
                    · Dir. {directorName}
                  </Text>
                ) : network ? (
                  <Text selectable={false} numberOfLines={1} style={styles.networkText}>
                    · {network}
                    {showStatus ? ` (${showStatus})` : ''}
                  </Text>
                ) : null}
              </View>

              <View style={styles.badgeStrip}>
                {ratings?.rated ? (
                  <View style={styles.ratedChip}>
                    <Text selectable={false} style={styles.ratedText}>
                      {ratings.rated}
                    </Text>
                  </View>
                ) : null}
                {media.imdb_id ? (
                  <Pressable
                    onPress={handleOpenImdb}
                    hitSlop={6}
                    style={({ pressed }) => [styles.imdbChip, pressed && { opacity: 0.78 }]}
                  >
                    <Text selectable={false} style={styles.imdbChipText}>
                      IMDb
                    </Text>
                    <AppIcon name="external" size={11} color={Palette.glassInk} />
                  </Pressable>
                ) : null}
              </View>
            </View>
          </View>
        </Animated.View>

        {/* Instagram-style Compact Circular Friend Ratings Pill */}
        {friendRatings.length > 0 && (
          <Animated.View entering={FadeInDown.delay(60).duration(220)}>
            <SpringPressable
              onPress={() => {
                triggerHaptic('tap');
                setFriendRatingsModalOpen(true);
              }}
              style={styles.friendRatedPill}
            >
              <View style={styles.friendAvatarStack}>
                {friendRatings.slice(0, 3).map((fr, idx) => {
                  const tone = friendToneForId(fr.user_id);
                  const initials = (fr.display_name || fr.username || 'F')
                    .slice(0, 2)
                    .toUpperCase();
                  return (
                    <View
                      key={fr.user_id}
                      style={[
                        styles.friendAvatarBadge,
                        { backgroundColor: tone.bg, marginLeft: idx === 0 ? 0 : -8, zIndex: 3 - idx },
                      ]}
                    >
                      <Text selectable={false} style={[styles.friendAvatarText, { color: tone.ink }]}>
                        {initials}
                      </Text>
                    </View>
                  );
                })}
              </View>

              <Text selectable={false} numberOfLines={1} style={styles.friendSummaryText}>
                {(() => {
                  const first = friendRatings[0];
                  const firstHandle = first.username
                    ? `@${first.username}`
                    : first.display_name || 'Your friend';
                  if (friendRatings.length === 1) {
                    if (first.rating !== null && first.rating !== undefined) {
                      return `Rated by ${firstHandle}`;
                    }
                    return first.is_favorite ? `Favorited by ${firstHandle}` : `Watched by ${firstHandle}`;
                  }
                  const othersCount = friendRatings.length - 1;
                  return `Rated by ${firstHandle} & ${othersCount} ${othersCount === 1 ? 'other' : 'others'}`;
                })()}
              </Text>

              <AppIcon name="chevron_right" size={14} color={Palette.textSecondary} />
            </SpringPressable>
          </Animated.View>
        )}

        {/* Expandable Synopsis (placed cleanly near top like F1 mockup) */}
        {overview ? (
          <View style={styles.section}>
            <Text
              selectable={false}
              numberOfLines={expandOverview ? undefined : 4}
              style={styles.synopsisText}
            >
              {overview}
            </Text>
            {hasLongOverview && (
              <Pressable onPress={() => setExpandOverview((v) => !v)} hitSlop={8}>
                <Text selectable={false} style={styles.moreLink}>
                  {expandOverview ? 'Show Less' : 'Read More'}
                </Text>
              </Pressable>
            )}
          </View>
        ) : null}

        {/* Multi-Source Ratings & Genres */}
        {(ratings?.imdb ||
          ratings?.rotten_tomatoes != null ||
          ratings?.metacritic != null ||
          (media.vote_average && media.vote_average > 0) ||
          userEntry?.rating) && (
          <View style={styles.ratingsRow}>
            {ratings?.imdb ? (
              <View style={styles.ratingGlassPill}>
                <AppIcon name="star" size={11} color={Palette.goldLight} />
                <Text selectable={false} style={styles.ratingGoldValue}>
                  {ratings.imdb.score.toFixed(1)}
                </Text>
                <Text selectable={false} style={styles.ratingSource}>
                  IMDb
                </Text>
              </View>
            ) : null}

            {media.vote_average && media.vote_average > 0 ? (
              <View style={styles.ratingGlassPill}>
                <AppIcon name="star" size={11} color={Palette.goldLight} />
                <Text selectable={false} style={styles.ratingGoldValue}>
                  {media.vote_average.toFixed(1)}
                </Text>
                <Text selectable={false} style={styles.ratingSource}>
                  {media.tmdb_id > 0 ? 'TMDB' : 'TVmaze'}
                </Text>
              </View>
            ) : null}

            {ratings?.rotten_tomatoes != null ? (
              <View style={styles.ratingCoralPill}>
                <Text selectable={false} style={styles.ratingCoralValue}>
                  {ratings.rotten_tomatoes}%
                </Text>
                <Text selectable={false} style={styles.ratingSource}>
                  RT
                </Text>
              </View>
            ) : null}

            {ratings?.metacritic != null ? (
              <View style={styles.ratingBluePill}>
                <Text selectable={false} style={styles.ratingBlueValue}>
                  {ratings.metacritic}
                </Text>
                <Text selectable={false} style={styles.ratingSource}>
                  Metacritic
                </Text>
              </View>
            ) : null}

            {userEntry?.rating ? (
              <View style={styles.ratingSagePill}>
                <AppIcon name="star" size={11} color={Palette.sage} />
                <Text selectable={false} style={styles.ratingSageValue}>
                  {(userEntry.rating / 2).toFixed(1)}
                </Text>
                <Text selectable={false} style={styles.ratingSource}>
                  You
                </Text>
              </View>
            ) : null}
          </View>
        )}

        {media.genres.length > 0 && (
          <View style={styles.genresRow}>
            {media.genres.slice(0, 5).map((g) => (
              <View key={g} style={styles.genreChip}>
                <Text selectable={false} style={styles.genreText}>
                  {g}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* Unified Compact Glass Actions */}
        <Animated.View
          entering={FadeInDown.delay(80).duration(220)}
          style={styles.actionsRow}
        >
          <GoldButton
            label={isLogged ? 'Edit Log' : 'Log Title'}
            icon={isLogged ? 'star' : 'add'}
            onPress={() => openLogSheet(media)}
            style={{ flex: 1 }}
          />
          <AnimatedPressable
            onPress={handleToggleWatchlist}
            style={[
              styles.watchlistBtn,
              isWatchlisted && styles.watchlistBtnActive,
              watchlistAnimStyle,
            ]}
          >
            <WatchlistIcon
              size={16}
              color={isWatchlisted ? Palette.blue : Palette.glassInk}
              filled={isWatchlisted}
            />
            <Text
              selectable={false}
              style={[styles.watchlistBtnText, isWatchlisted && styles.watchlistBtnTextActive]}
            >
              {isWatchlisted ? 'Saved' : 'Watchlist'}
            </Text>
          </AnimatedPressable>
          <SpringPressable
            onPress={() => {
              triggerHaptic('tap');
              openRecommendSheet(media);
            }}
            accessibilityLabel="Recommend to a friend"
            style={styles.recommendBtn}
          >
            <AppIcon name="send" size={16} color={Palette.glassInk} />
          </SpringPressable>
        </Animated.View>

        {/* Cast Row (tall rounded portrait cards inspired by F1 mockup) */}
        {cast.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeaderBlock}>
              <Text selectable={false} style={styles.sectionEyebrow}>
                ENSEMBLE
              </Text>
              <Text selectable={false} style={styles.sectionTitle}>
                Cast
              </Text>
            </View>
            <FlatList
              data={cast}
              horizontal
              keyExtractor={(item, idx) => `${item.id}-${idx}`}
              showsHorizontalScrollIndicator={false}
              removeClippedSubviews={Platform.OS === 'android'}
              ItemSeparatorComponent={() => <View style={{ width: 10 }} />}
              renderItem={({ item }) => {
                const avatar = resolveImageUrl(item.profile_path, 'w185');
                return (
                  <View style={styles.castCard}>
                    <View style={styles.castAvatar}>
                      {avatar ? (
                        <Image
                          source={{ uri: avatar }}
                          recyclingKey={`cast-${item.id}`}
                          style={styles.castAvatarImg}
                          contentFit="cover"
                          cachePolicy="memory-disk"
                        />
                      ) : (
                        <View style={styles.castFallback}>
                          <Text selectable={false} style={styles.castFallbackLetter}>
                            {item.name.slice(0, 1).toUpperCase()}
                          </Text>
                        </View>
                      )}
                    </View>
                    <View style={styles.castMeta}>
                      <Text selectable={false} numberOfLines={1} style={styles.castName}>
                        {item.name}
                      </Text>
                      <Text selectable={false} numberOfLines={1} style={styles.castRole}>
                        {item.character}
                      </Text>
                    </View>
                  </View>
                );
              }}
            />
          </View>
        )}

        {/* Seasons & Episodes Browser (TV Shows) */}
        {media.media_type === 'tv' && seasons.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeaderBlock}>
              <Text selectable={false} style={styles.sectionEyebrow}>
                EPISODE GUIDE
              </Text>
              <Text selectable={false} style={styles.sectionTitle}>
                Seasons & Episodes
              </Text>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.seasonsRow}
            >
              {seasons.map((season) => {
                const active = selectedSeason === season.season_number;
                return (
                  <Pressable
                    key={season.id || season.season_number}
                    onPress={() => handleSelectSeason(season.season_number)}
                    style={[styles.seasonPill, active && styles.seasonPillActive]}
                  >
                    <Text
                      selectable={false}
                      style={[styles.seasonPillText, active && styles.seasonPillTextActive]}
                    >
                      Season {season.season_number}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {loadingSeason ? (
              <View style={styles.seasonLoading}>
                <ActivityIndicator color={Palette.glassInk} />
              </View>
            ) : currentEpisodes.length === 0 ? (
              <Text selectable={false} style={styles.noEpisodes}>
                No episode details available for this season.
              </Text>
            ) : (
              <View style={styles.episodesList}>
                {currentEpisodes.map((ep) => {
                  const still = resolveImageUrl(ep.still_path, 'w185');
                  return (
                    <View key={ep.id || ep.episode_number} style={styles.episodeCard}>
                      {still ? (
                        <Image
                          source={{ uri: still }}
                          recyclingKey={`ep-${ep.id}`}
                          style={styles.episodeStill}
                          contentFit="cover"
                          cachePolicy="memory-disk"
                        />
                      ) : null}
                      <View style={styles.episodeBody}>
                        <Text selectable={false} style={styles.episodeCode}>
                          S{ep.season_number} · E{ep.episode_number}
                          {ep.runtime ? ` · ${ep.runtime}m` : ''}
                        </Text>
                        <Text selectable={false} numberOfLines={2} style={styles.episodeTitle}>
                          {ep.name}
                        </Text>
                        {ep.overview ? (
                          <Text selectable={false} numberOfLines={2} style={styles.episodeDesc}>
                            {ep.overview}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        )}
      </ScrollView>
      {/* Clean Instagram-style Friend Ratings Popover Modal */}
      <Modal
        visible={friendRatingsModalOpen}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setFriendRatingsModalOpen(false)}
      >
        <Pressable
          style={styles.friendModalBackdrop}
          onPress={() => setFriendRatingsModalOpen(false)}
        >
          <Pressable
            style={styles.friendModalCard}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.friendModalHeader}>
              <Text selectable={false} style={styles.friendModalTitle}>
                Friends&apos; Ratings
              </Text>
              <Pressable
                onPress={() => setFriendRatingsModalOpen(false)}
                hitSlop={10}
                style={styles.friendModalClose}
              >
                <AppIcon name="close" size={15} color={Palette.textSecondary} />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              style={styles.friendModalList}
              contentContainerStyle={styles.friendModalListContent}
            >
              {friendRatings.map((fr) => {
                const tone = friendToneForId(fr.user_id);
                const handle = fr.username ? `@${fr.username}` : fr.display_name || 'Friend';
                const initials = (fr.display_name || fr.username || 'F')
                  .slice(0, 2)
                  .toUpperCase();

                return (
                  <Pressable
                    key={fr.user_id}
                    onPress={() => {
                      triggerHaptic('tap');
                      setFriendRatingsModalOpen(false);
                      const target = fr.username || fr.user_id;
                      router.push(`/user/${encodeURIComponent(target)}` as Href);
                    }}
                    style={({ pressed }) => [
                      styles.friendModalRow,
                      pressed && { opacity: 0.78 },
                    ]}
                  >
                    <View style={[styles.friendModalAvatar, { backgroundColor: tone.bg }]}>
                      <Text selectable={false} style={[styles.friendModalAvatarText, { color: tone.ink }]}>
                        {initials}
                      </Text>
                    </View>

                    <Text selectable={false} numberOfLines={1} style={styles.friendModalHandle}>
                      {handle}
                    </Text>

                    <View style={styles.friendModalRatingPill}>
                      {fr.rating !== null && fr.rating !== undefined ? (
                        <>
                          <AppIcon name="star" size={13} color={Palette.goldLight} />
                          <Text selectable={false} style={styles.friendModalRatingText}>
                            {(fr.rating / 2).toFixed(1)}
                          </Text>
                        </>
                      ) : fr.is_favorite ? (
                        <AppIcon name="favorite" size={13} color={Palette.goldLight} />
                      ) : (
                        <AppIcon name="check" size={13} color={Palette.sage} />
                      )}
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: GalleryPalette.canvas,
  },
  ambientBackdropGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 290,
    experimental_backgroundImage:
      'linear-gradient(180deg, rgba(245, 242, 235, 0.07) 0%, rgba(16, 16, 18, 0) 100%)',
  },
  centeredScreen: {
    flex: 1,
    backgroundColor: GalleryPalette.canvas,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 24,
  },
  loadingText: {
    color: Palette.textSecondary,
    fontSize: 13,
  },
  errorTitle: {
    color: Palette.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  topNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 8,
  },
  backPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    height: 36,
    borderRadius: 999,
    backgroundColor: Palette.glassBg,
    experimental_backgroundImage: Palette.glassGradient,
    borderWidth: 1,
    borderColor: Palette.glassBorder,
  },
  backPillText: {
    color: Palette.glassInk,
    fontSize: 13,
    fontWeight: '700',
  },
  topPillsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaPill: {
    paddingHorizontal: 10,
    height: 32,
    borderRadius: 999,
    backgroundColor: 'rgba(20, 24, 34, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaPillText: {
    color: Palette.textPrimary,
    fontSize: 11,
    fontWeight: '700',
  },
  metaScorePill: {
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: 10,
    height: 32,
    borderRadius: 999,
    backgroundColor: 'rgba(20, 24, 34, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaScoreText: {
    color: Palette.goldLight,
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  scrollBody: {
    paddingHorizontal: 16,
    gap: 16,
  },
  heroFrame: {
    width: '100%',
    height: 224,
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    position: 'relative',
    justifyContent: 'flex-end',
  },
  backdropImg: {
    ...StyleSheet.absoluteFill,
  },
  heroBlurredBg: {
    ...StyleSheet.absoluteFill,
    opacity: 0.55,
    transform: [{ scale: 1.08 }],
  },
  heroPosterTint: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(11, 12, 16, 0.42)',
  },
  heroCenteredPoster: {
    position: 'absolute',
    alignSelf: 'center',
    top: 14,
    width: 118,
    height: 176,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
  },
  backdropEmpty: {
    ...StyleSheet.absoluteFill,
    backgroundColor: Palette.cardElevated,
  },
  heroScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '48%',
    experimental_backgroundImage:
      'linear-gradient(180deg, rgba(11,12,16,0) 0%, rgba(11,12,16,0.82) 100%)',
  },
  heroBottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: 12,
  },
  heroTrailerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    height: 38,
    borderRadius: 999,
    backgroundColor: '#0D1018',
    borderWidth: 1,
    borderColor: 'rgba(240, 214, 163, 0.36)',
  },
  heroCornerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
  },
  heroGlassIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#0D1018',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroGlassBtnActive: {
    borderColor: Palette.blue,
  },
  heroGlassActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    height: 38,
    borderRadius: 999,
    backgroundColor: '#0D1018',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.24)',
  },
  heroGlassLoggedPill: {
    borderColor: Palette.sage,
  },
  heroGlassActionText: {
    color: Palette.glassInk,
    fontSize: 12.5,
    fontWeight: '700',
  },
  identityBlock: {
    gap: 10,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  miniPoster: {
    width: 62,
    aspectRatio: 2 / 3,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: Palette.cardElevated,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  miniPosterImg: {
    width: '100%',
    height: '100%',
  },
  titleMeta: {
    flex: 1,
    gap: 4,
  },
  title: {
    color: GalleryPalette.ivory,
    fontFamily: Fonts?.serif,
    fontSize: 25,
    fontWeight: '700',
    lineHeight: 30,
    letterSpacing: -0.2,
  },
  subMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 5,
  },
  subMetaText: {
    color: Palette.textSecondary,
    fontSize: 12.5,
    fontWeight: '600',
  },
  networkText: {
    color: Palette.blue,
    fontSize: 12.5,
    fontWeight: '600',
  },
  badgeStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  ratedChip: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    backgroundColor: Palette.card,
  },
  ratedText: {
    color: Palette.textPrimary,
    fontSize: 10,
    fontWeight: '700',
  },
  imdbChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: Palette.glassBg,
    borderWidth: 1,
    borderColor: Palette.glassBorder,
  },
  imdbChipText: {
    color: Palette.glassInk,
    fontSize: 10,
    fontWeight: '700',
  },
  section: {
    gap: 8,
  },
  synopsisText: {
    color: Palette.textSecondary,
    fontSize: 14,
    lineHeight: 21,
  },
  moreLink: {
    color: Palette.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  ratingsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  ratingGlassPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: Palette.glassBg,
    borderWidth: 1,
    borderColor: Palette.glassBorder,
  },
  ratingGoldValue: {
    color: Palette.goldLight,
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  ratingCoralPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: Palette.coralTint,
    borderWidth: 1,
    borderColor: 'rgba(224, 122, 122, 0.35)',
  },
  ratingCoralValue: {
    color: Palette.coral,
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  ratingBluePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: Palette.blueTint,
    borderWidth: 1,
    borderColor: 'rgba(124, 166, 232, 0.35)',
  },
  ratingBlueValue: {
    color: Palette.blue,
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  ratingSagePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: Palette.sageTint,
    borderWidth: 1,
    borderColor: 'rgba(126, 191, 157, 0.35)',
  },
  ratingSageValue: {
    color: Palette.sage,
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  ratingSource: {
    color: Palette.textSecondary,
    fontSize: 10,
    fontWeight: '600',
  },
  genresRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  genreChip: {
    paddingHorizontal: 11,
    paddingVertical: 5.5,
    borderRadius: 999,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  genreText: {
    color: Palette.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  recommendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: GalleryPalette.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  watchlistBtn: {
    flexDirection: 'row',
    gap: 7,
    paddingHorizontal: 18,
    paddingVertical: 11,
    minHeight: 44,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    experimental_backgroundImage:
      'linear-gradient(145deg, rgba(255, 255, 255, 0.18) 0%, rgba(255, 255, 255, 0.06) 100%)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  watchlistBtnActive: {
    backgroundColor: Palette.blueTint,
    borderColor: 'rgba(134, 176, 247, 0.6)',
  },
  watchlistBtnText: {
    color: Palette.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  watchlistBtnTextActive: {
    color: Palette.blue,
  },
  sectionHeaderBlock: {
    gap: 2,
  },
  sectionEyebrow: {
    color: Palette.textMuted,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  sectionTitle: {
    color: GalleryPalette.ivory,
    fontFamily: Fonts?.serif,
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  castCard: {
    width: 96,
    backgroundColor: GalleryPalette.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: GalleryPalette.border,
    overflow: 'hidden',
  },
  castAvatar: {
    width: '100%',
    aspectRatio: 4 / 5,
    backgroundColor: Palette.cardElevated,
  },
  castAvatarImg: {
    width: '100%',
    height: '100%',
  },
  castFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  castFallbackLetter: {
    color: Palette.textMuted,
    fontSize: 20,
    fontWeight: '700',
  },
  castMeta: {
    paddingHorizontal: 8,
    paddingVertical: 7,
    gap: 2,
  },
  castName: {
    color: Palette.textPrimary,
    fontSize: 11.5,
    fontWeight: '700',
  },
  castRole: {
    color: Palette.textMuted,
    fontSize: 10,
  },
  seasonsRow: {
    gap: 8,
  },
  seasonPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  seasonPillActive: {
    backgroundColor: Palette.glassBg,
    borderColor: Palette.glassBorder,
  },
  seasonPillText: {
    color: Palette.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  seasonPillTextActive: {
    color: Palette.glassInk,
  },
  seasonLoading: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  noEpisodes: {
    color: Palette.textMuted,
    fontSize: 13,
  },
  episodesList: {
    gap: 10,
  },
  episodeCard: {
    flexDirection: 'row',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    backgroundColor: GalleryPalette.card,
    borderWidth: 1,
    borderColor: GalleryPalette.border,
  },
  episodeStill: {
    width: 108,
    height: 64,
    borderRadius: 10,
    backgroundColor: Palette.cardElevated,
  },
  episodeBody: {
    flex: 1,
    gap: 3,
  },
  episodeCode: {
    color: Palette.goldMid,
    fontSize: 11,
    fontWeight: '700',
  },
  episodeTitle: {
    color: Palette.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  episodeDesc: {
    color: Palette.textSecondary,
    fontSize: 11,
    lineHeight: 16,
  },
  friendRatedPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(24, 28, 40, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.13)',
  },
  friendAvatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  friendAvatarBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: '#181C28',
    alignItems: 'center',
    justifyContent: 'center',
  },
  friendAvatarText: {
    fontSize: 8.5,
    fontWeight: '800',
  },
  friendSummaryText: {
    color: Palette.textPrimary,
    fontSize: 12,
    fontWeight: '600',
    maxWidth: 230,
  },
  friendModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(7, 8, 12, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  friendModalCard: {
    width: '100%',
    maxWidth: 340,
    maxHeight: 380,
    borderRadius: 24,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.glassBorder,
    padding: 16,
    gap: 12,
  },
  friendModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  friendModalTitle: {
    color: Palette.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  friendModalClose: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  friendModalList: {
    maxHeight: 280,
  },
  friendModalListContent: {
    gap: 8,
  },
  friendModalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.07)',
  },
  friendModalAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  friendModalAvatarText: {
    fontSize: 11,
    fontWeight: '800',
  },
  friendModalHandle: {
    flex: 1,
    color: Palette.textPrimary,
    fontSize: 13.5,
    fontWeight: '600',
  },
  friendModalRatingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(240, 214, 163, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(240, 214, 163, 0.28)',
  },
  friendModalRatingText: {
    color: Palette.goldLight,
    fontSize: 12.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
