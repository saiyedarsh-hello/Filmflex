import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GoldButton } from '@/components/GoldButton';
import { BackArrowIcon } from '@/components/Icons';
import { Palette } from '@/constants/theme';
import { useCinePulse } from '@/context/CinePulseContext';
import { fetchMediaDetails, fetchSeasonEpisodes } from '@/lib/api';
import { getMediaYear, resolveImageUrl } from '@/lib/media-utils';
import type {
  MediaDetailsBundle,
  MediaType,
  TMDBCastMember,
  TMDBEpisode,
} from '@/types/media';

interface MediaDetailScreenProps {
  mediaType: MediaType;
  id: string;
}

export function MediaDetailScreen({ mediaType, id }: MediaDetailScreenProps) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { entriesById, toggleWatchlist, openLogSheet } = useCinePulse();

  const [details, setDetails] = useState<MediaDetailsBundle | null>(null);
  const [selectedSeason, setSelectedSeason] = useState<number>(1);
  const [episodesBySeason, setEpisodesBySeason] = useState<Record<number, TMDBEpisode[]>>({});
  const [loadingSeason, setLoadingSeason] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [expandOverview, setExpandOverview] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setErrorMsg(null);

    fetchMediaDetails(mediaType, id, controller.signal)
      .then((bundle) => {
        if (controller.signal.aborted) return;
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
  }, [mediaType, id]);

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
        <ActivityIndicator size="large" color={Palette.goldLight} />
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

  const backdropUrl = resolveImageUrl(media.backdrop_path, 'w780');
  const posterUrl = resolveImageUrl(media.poster_path, 'w342');
  const year = getMediaYear(media.release_date);
  const cast: TMDBCastMember[] = details.item?.credits?.cast?.slice(0, 12) || [];
  const currentEpisodes = episodesBySeason[selectedSeason] || [];
  const overview = media.overview?.trim() || '';
  const hasLongOverview = overview.length > 170;

  const handleOpenImdb = async () => {
    if (!media.imdb_id) return;
    await WebBrowser.openBrowserAsync(`https://www.imdb.com/title/${media.imdb_id}/`);
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 20) + 24 }}
      >
        {/* Hero Backdrop (w780) */}
        <View style={styles.heroBanner}>
          {backdropUrl ? (
            <Image
              source={{ uri: backdropUrl }}
              style={styles.backdropImg}
              contentFit="cover"
              cachePolicy="memory-disk"
            />
          ) : null}
          <View style={styles.backdropTopFade} pointerEvents="none" />
          <View style={styles.backdropBottomFade} pointerEvents="none" />

          <Pressable
            onPress={() => router.back()}
            hitSlop={10}
            style={[styles.backButton, { top: Math.max(insets.top, 12) + 6 }]}
          >
            <BackArrowIcon size={20} color={Palette.textPrimary} />
          </Pressable>
        </View>

        {/* Main Content overlapping bottom of backdrop */}
        <View style={styles.body}>
          {/* Poster + Core Metadata */}
          <View style={styles.heroRow}>
            <View style={styles.posterCard}>
              {posterUrl ? (
                <Image
                  source={{ uri: posterUrl }}
                  style={styles.posterImg}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                />
              ) : (
                <View style={styles.posterFallback}>
                  <Text selectable={false} style={styles.posterFallbackText}>
                    {media.title.slice(0, 1).toUpperCase()}
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.identity}>
              <View style={styles.metaBadges}>
                <View style={styles.typeChip}>
                  <Text selectable={false} style={styles.typeChipText}>
                    {media.media_type === 'tv' ? 'Series' : 'Film'}
                  </Text>
                </View>
                {year ? (
                  <Text selectable={false} style={styles.metaText}>
                    {year}
                  </Text>
                ) : null}
                {media.runtime ? (
                  <Text selectable={false} style={styles.metaText}>
                    {media.runtime}m
                  </Text>
                ) : null}
                {ratings?.rated ? (
                  <View style={styles.ratedChip}>
                    <Text selectable={false} style={styles.ratedText}>
                      {ratings.rated}
                    </Text>
                  </View>
                ) : null}
              </View>

              <Text selectable={false} style={styles.title}>
                {media.title}
              </Text>

              {network ? (
                <Text selectable={false} style={styles.networkText}>
                  {network}
                  {showStatus ? ` · ${showStatus}` : ''}
                </Text>
              ) : null}

              {media.imdb_id ? (
                <Pressable
                  onPress={handleOpenImdb}
                  hitSlop={6}
                  style={({ pressed }) => [styles.imdbChip, pressed && { opacity: 0.75 }]}
                >
                  <Text selectable={false} style={styles.imdbChipText}>
                    IMDb ↗
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          {/* Multi-Source Ratings Row */}
          {(ratings?.imdb ||
            ratings?.rotten_tomatoes != null ||
            ratings?.metacritic != null ||
            (media.vote_average && media.vote_average > 0) ||
            userEntry?.rating) && (
            <View style={styles.ratingsRow}>
              {ratings?.imdb ? (
                <View style={styles.ratingGoldPill}>
                  <Text selectable={false} style={styles.ratingGoldValue}>
                    ★ {ratings.imdb.score.toFixed(1)}
                  </Text>
                  <Text selectable={false} style={styles.ratingSource}>
                    IMDb
                  </Text>
                </View>
              ) : null}

              {media.vote_average && media.vote_average > 0 ? (
                <View style={styles.ratingGoldPill}>
                  <Text selectable={false} style={styles.ratingGoldValue}>
                    ★ {media.vote_average.toFixed(1)}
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
                  <Text selectable={false} style={styles.ratingSageValue}>
                    ★ {(userEntry.rating / 2).toFixed(1)}
                  </Text>
                  <Text selectable={false} style={styles.ratingSource}>
                    You
                  </Text>
                </View>
              ) : null}
            </View>
          )}

          {/* Genres */}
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

          {/* Primary Actions: Log & Watchlist */}
          <View style={styles.actionsRow}>
            <GoldButton
              label={
                isLogged
                  ? userEntry?.rating
                    ? `Logged · ★ ${(userEntry.rating / 2).toFixed(1)}`
                    : 'Logged · Edit'
                  : 'Log / Rate'
              }
              onPress={() => openLogSheet(media)}
              style={{ flex: 1 }}
            />
            <Pressable
              onPress={() => toggleWatchlist(media)}
              style={({ pressed }) => [
                styles.watchlistBtn,
                isWatchlisted && styles.watchlistBtnActive,
                pressed && { opacity: 0.8 },
              ]}
            >
              <Text
                selectable={false}
                style={[styles.watchlistBtnText, isWatchlisted && styles.watchlistBtnTextActive]}
              >
                {isWatchlisted ? '✓ In Watchlist' : '+ Watchlist'}
              </Text>
            </Pressable>
          </View>

          {/* Expandable Synopsis */}
          {overview ? (
            <View style={styles.section}>
              <Text selectable={false} style={styles.sectionTitle}>
                Synopsis
              </Text>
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
                    {expandOverview ? 'Show less' : 'Read more'}
                  </Text>
                </Pressable>
              )}
            </View>
          ) : null}

          {/* Cast Row (w185) */}
          {cast.length > 0 && (
            <View style={styles.section}>
              <Text selectable={false} style={styles.sectionTitle}>
                Cast
              </Text>
              <FlatList
                data={cast}
                horizontal
                keyExtractor={(item, idx) => `${item.id}-${idx}`}
                showsHorizontalScrollIndicator={false}
                ItemSeparatorComponent={() => <View style={{ width: 10 }} />}
                renderItem={({ item }) => {
                  const avatar = resolveImageUrl(item.profile_path, 'w185');
                  return (
                    <View style={styles.castCard}>
                      <View style={styles.castAvatar}>
                        {avatar ? (
                          <Image
                            source={{ uri: avatar }}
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
                      <Text selectable={false} numberOfLines={1} style={styles.castName}>
                        {item.name}
                      </Text>
                      <Text selectable={false} numberOfLines={1} style={styles.castRole}>
                        {item.character}
                      </Text>
                    </View>
                  );
                }}
              />
            </View>
          )}

          {/* Seasons & Episodes Browser (TV Shows) */}
          {media.media_type === 'tv' && seasons.length > 0 && (
            <View style={styles.section}>
              <Text selectable={false} style={styles.sectionTitle}>
                Seasons & Episodes
              </Text>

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
                        S{season.season_number}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {loadingSeason ? (
                <View style={styles.seasonLoading}>
                  <ActivityIndicator color={Palette.goldLight} />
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
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.canvas,
  },
  centeredScreen: {
    flex: 1,
    backgroundColor: Palette.canvas,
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
  heroBanner: {
    width: '100%',
    height: 230,
    backgroundColor: Palette.surface,
    position: 'relative',
    overflow: 'hidden',
  },
  backdropImg: {
    width: '100%',
    height: '100%',
    opacity: 0.45,
  },
  backdropTopFade: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 90,
    backgroundColor: 'rgba(11, 12, 16, 0.35)',
  },
  backdropBottomFade: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 110,
    backgroundColor: 'rgba(11, 12, 16, 0.72)',
  },
  backButton: {
    position: 'absolute',
    left: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(11, 12, 16, 0.78)',
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    marginTop: -64,
    paddingHorizontal: 16,
    gap: 18,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 14,
  },
  posterCard: {
    width: 116,
    aspectRatio: 2 / 3,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
  },
  posterImg: {
    width: '100%',
    height: '100%',
  },
  posterFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  posterFallbackText: {
    color: Palette.textMuted,
    fontSize: 32,
    fontWeight: '700',
  },
  identity: {
    flex: 1,
    gap: 7,
    paddingBottom: 2,
  },
  metaBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  typeChip: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(244, 246, 250, 0.08)',
    borderWidth: 1,
    borderColor: Palette.borderStrong,
  },
  typeChipText: {
    color: Palette.textPrimary,
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  metaText: {
    color: Palette.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  ratedChip: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
  },
  ratedText: {
    color: Palette.textSecondary,
    fontSize: 10,
    fontWeight: '700',
  },
  title: {
    color: Palette.textPrimary,
    fontSize: 22,
    fontWeight: '800',
    lineHeight: 27,
    letterSpacing: -0.3,
  },
  networkText: {
    color: Palette.blue,
    fontSize: 12,
    fontWeight: '600',
  },
  imdbChip: {
    alignSelf: 'flex-start',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: Palette.goldTint,
    borderWidth: 1,
    borderColor: Palette.goldBorder,
  },
  imdbChipText: {
    color: Palette.goldLight,
    fontSize: 11,
    fontWeight: '700',
  },
  ratingsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  ratingGoldPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: Palette.goldTint,
    borderWidth: 1,
    borderColor: Palette.goldBorder,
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
    paddingHorizontal: 10,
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
    paddingHorizontal: 10,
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
    paddingHorizontal: 10,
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
    paddingHorizontal: 10,
    paddingVertical: 5,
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
    gap: 10,
  },
  watchlistBtn: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    minHeight: 42,
    borderRadius: 999,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  watchlistBtnActive: {
    backgroundColor: Palette.blueTint,
    borderColor: 'rgba(124, 166, 232, 0.45)',
  },
  watchlistBtnText: {
    color: Palette.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  watchlistBtnTextActive: {
    color: Palette.blue,
  },
  section: {
    gap: 10,
  },
  sectionTitle: {
    color: Palette.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  synopsisText: {
    color: Palette.textSecondary,
    fontSize: 14,
    lineHeight: 21,
  },
  moreLink: {
    color: Palette.goldLight,
    fontSize: 13,
    fontWeight: '700',
  },
  castCard: {
    width: 88,
    backgroundColor: Palette.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: 7,
    gap: 5,
    alignItems: 'center',
  },
  castAvatar: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 10,
    overflow: 'hidden',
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
    fontSize: 18,
    fontWeight: '700',
  },
  castName: {
    color: Palette.textPrimary,
    fontSize: 11,
    fontWeight: '600',
    width: '100%',
    textAlign: 'center',
  },
  castRole: {
    color: Palette.textMuted,
    fontSize: 10,
    width: '100%',
    textAlign: 'center',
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
    backgroundColor: Palette.goldTint,
    borderColor: Palette.goldBorder,
  },
  seasonPillText: {
    color: Palette.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  seasonPillTextActive: {
    color: Palette.goldLight,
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
    padding: 10,
    borderRadius: 14,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  episodeStill: {
    width: 104,
    height: 62,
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
});
