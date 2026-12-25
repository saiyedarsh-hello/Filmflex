import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import React, { useMemo, useRef } from 'react';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import { AppIcon } from '@/components/Icons';
import { FestivalPalette, Fonts, GalleryPalette, Palette } from '@/constants/theme';
import { useCinePulse } from '@/context/CinePulseContext';
import { getMediaRouteTarget, getMediaYear, resolveImageUrl } from '@/lib/media-utils';
import type { Media } from '@/types/media';

interface MediaCardProps {
  media: Media;
  width?: number;
  rank?: number;
  centeredMeta?: boolean;
  variant?: 'default' | 'festival' | 'gallery';
  style?: ViewStyle;
  onStatusBadgePress?: () => void;
}

export const MediaCard = React.memo(function MediaCard({
  media,
  width,
  rank,
  centeredMeta = false,
  variant = 'default',
  style,
  onStatusBadgePress,
}: MediaCardProps) {
  const router = useRouter();
  const isFestival = variant === 'festival';
  const isGallery = variant === 'gallery';
  const {
    entriesById,
    openQuickActions,
    updateQuickActionsPointer,
    finishQuickActionsGesture,
  } = useCinePulse();
  const holdActiveRef = useRef(false);

  const entry = entriesById[media.id];
  const posterUrl = resolveImageUrl(media.poster_path, 'w342');
  const year = getMediaYear(media.release_date);
  const starRating = entry?.rating ? (entry.rating / 2).toFixed(1) : null;
  const isLogged = entry && entry.status !== 'watchlist';
  const isWatchlisted = entry?.status === 'watchlist';

  const composedGesture = useMemo(() => {
    const panAfterHold = Gesture.Pan()
      .activateAfterLongPress(850)
      .minDistance(1000)
      .runOnJS(true)
      .onStart((e) => {
        holdActiveRef.current = true;
        openQuickActions(media, { x: e.absoluteX, y: e.absoluteY });
      })
      .onUpdate((e) => {
        if (holdActiveRef.current) {
          updateQuickActionsPointer(e.absoluteX, e.absoluteY);
        }
      })
      .onFinalize(() => {
        if (holdActiveRef.current) {
          holdActiveRef.current = false;
          finishQuickActionsGesture();
        }
      });

    const tapGesture = Gesture.Tap()
      .maxDuration(380)
      .maxDistance(12)
      .runOnJS(true)
      .onEnd((_e, success) => {
        if (success && !holdActiveRef.current) {
          router.push(getMediaRouteTarget(media));
        }
      });

    return Gesture.Exclusive(panAfterHold, tapGesture);
  }, [
    finishQuickActionsGesture,
    media,
    openQuickActions,
    router,
    updateQuickActionsPointer,
  ]);

  return (
    <GestureDetector gesture={composedGesture}>
      <View
        style={[
          styles.container,
          width ? { width } : styles.fluidWidth,
          style,
        ]}
      >
        <View
          style={[
            styles.posterFrame,
            isFestival && styles.festivalPosterFrame,
            isGallery && styles.galleryPosterFrame,
            rank !== undefined && styles.featuredPosterFrame,
            rank !== undefined && isFestival && styles.featuredFestivalFrame,
          ]}
        >
          {posterUrl ? (
            <Image
              source={{ uri: posterUrl }}
              recyclingKey={media.id}
              style={styles.posterImage}
              contentFit="cover"
              cachePolicy="memory-disk"
              transition={0}
            />
          ) : (
            <View style={styles.posterFallback}>
              <Text selectable={false} style={styles.fallbackInitial}>
                {media.title.slice(0, 1).toUpperCase()}
              </Text>
            </View>
          )}

          {/* Lightweight bottom scrim for poster legibility */}
          <View pointerEvents="none" style={styles.bottomScrim} />

          {/* Top-right user status or rating glass badge */}
          <View style={styles.statusCluster}>
            {entry?.isFavorite && (
              <View style={styles.favDot}>
                <AppIcon name="favorite" size={11} color={Palette.goldLight} />
              </View>
            )}
            {starRating ? (
              <View style={[styles.userRatingBadge, styles.ratingBadgeRow]}>
                <AppIcon name="star" size={10} color="#FFFFFF" />
                <Text selectable={false} style={styles.userRatingText}>
                  {starRating}
                </Text>
              </View>
            ) : isWatchlisted ? (
              <View style={styles.watchlistBadge}>
                <AppIcon name="bookmark" size={11} color={Palette.blue} />
              </View>
            ) : media.vote_average && media.vote_average > 0 ? (
              <View style={[styles.scoreBadge, styles.ratingBadgeRow]}>
                <AppIcon name="star" size={10} color={Palette.goldLight} />
                <Text selectable={false} style={styles.scoreBadgeText}>
                  {media.vote_average.toFixed(1)}
                </Text>
              </View>
            ) : null}
          </View>

          {/* Chart-style rank numeral with safe horizontal padding so digits never clip */}
          {rank !== undefined ? (
            <View pointerEvents="none" style={styles.rankBadgeWrap}>
              <Text
                selectable={false}
                style={[styles.rankNumber, isFestival && styles.rankNumberFestival]}
              >
                {rank}
              </Text>
            </View>
          ) : null}

          {/* Optional clickable Logged pill in My List */}
          {onStatusBadgePress && isLogged && (
            <Pressable
              onPress={onStatusBadgePress}
              hitSlop={8}
              style={({ pressed }) => [styles.loggedPill, pressed && { opacity: 0.75 }]}
            >
              <Text selectable={false} style={styles.loggedPillText}>
                Logged
              </Text>
            </Pressable>
          )}
        </View>

        <View style={[styles.meta, centeredMeta && styles.metaCentered]}>
          <Text
            selectable={false}
            numberOfLines={1}
            style={[
              styles.title,
              centeredMeta && styles.titleFeatured,
              isGallery && styles.titleGallery,
            ]}
          >
            {media.title}
          </Text>
          <Text
            selectable={false}
            numberOfLines={1}
            style={[
              styles.subText,
              centeredMeta && styles.subTextCentered,
              isGallery && styles.subTextGallery,
            ]}
          >
            {isFestival
              ? `${year || (media.media_type === 'tv' ? 'Series' : 'Film')}${
                  media.genres?.[0] ? ` · ${media.genres[0]}` : ''
                }`
              : `${year ? `${year} · ` : ''}${media.media_type === 'tv' ? 'Series' : 'Film'}${
                  media.genres?.[0] ? ` · ${media.genres[0]}` : ''
                }`}
          </Text>
        </View>
      </View>
    </GestureDetector>
  );
});

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  fluidWidth: {
    flex: 1,
  },
  posterFrame: {
    width: '100%',
    aspectRatio: 2 / 3,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: 'rgba(245, 243, 238, 0.10)',
  },
  featuredPosterFrame: {
    borderRadius: 22,
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  festivalPosterFrame: {
    backgroundColor: FestivalPalette.card,
    borderColor: 'rgba(220, 238, 234, 0.14)',
  },
  featuredFestivalFrame: {
    borderColor: FestivalPalette.limeBorder,
  },
  galleryPosterFrame: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
    backgroundColor: GalleryPalette.card,
    borderColor: GalleryPalette.border,
  },
  posterImage: {
    width: '100%',
    height: '100%',
  },
  posterFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.cardElevated,
  },
  fallbackInitial: {
    color: Palette.textMuted,
    fontSize: 28,
    fontWeight: '700',
  },
  bottomScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '40%',
    experimental_backgroundImage:
      'linear-gradient(180deg, rgba(11,12,16,0) 0%, rgba(11,12,16,0.86) 100%)',
  },
  statusCluster: {
    position: 'absolute',
    top: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  favDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(11, 12, 16, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(240, 214, 163, 0.48)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ratingBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  userRatingBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    experimental_backgroundImage: Palette.glassGradient,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.42)',
  },
  userRatingText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  scoreBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 999,
    backgroundColor: 'rgba(11, 12, 16, 0.76)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  scoreBadgeText: {
    color: Palette.goldLight,
    fontSize: 10,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  watchlistBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 999,
    backgroundColor: 'rgba(11, 12, 16, 0.80)',
    borderWidth: 1,
    borderColor: 'rgba(134, 176, 247, 0.55)',
  },
  watchlistBadgeText: {
    color: Palette.blue,
    fontSize: 9,
    fontWeight: '800',
  },
  rankBadgeWrap: {
    position: 'absolute',
    left: 12,
    bottom: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  rankNumber: {
    color: '#FFFFFF',
    fontSize: 38,
    fontWeight: '900',
    lineHeight: 46,
    letterSpacing: -1,
    includeFontPadding: true,
    textShadowColor: 'rgba(0, 0, 0, 0.9)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },
  rankNumberFestival: {
    color: FestivalPalette.lime,
  },
  loggedPill: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 999,
    backgroundColor: 'rgba(11, 12, 16, 0.88)',
    borderWidth: 1,
    borderColor: Palette.sage,
  },
  loggedPillText: {
    color: Palette.sage,
    fontSize: 10,
    fontWeight: '700',
  },
  meta: {
    paddingHorizontal: 2,
    gap: 2,
  },
  metaCentered: {
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  title: {
    color: Palette.textPrimary,
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: -0.15,
  },
  titleFeatured: {
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
  },
  titleGallery: {
    fontFamily: Fonts?.serif,
    color: GalleryPalette.ivory,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  subText: {
    color: Palette.textSecondary,
    fontSize: 11,
  },
  subTextCentered: {
    fontSize: 12,
    textAlign: 'center',
  },
  subTextGallery: {
    color: GalleryPalette.stone,
  },
});
