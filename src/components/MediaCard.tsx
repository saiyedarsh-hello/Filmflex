import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import React, { useCallback, useRef } from 'react';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { Palette } from '@/constants/theme';
import { useCinePulse } from '@/context/CinePulseContext';
import { getMediaRouteTarget, getMediaYear, resolveImageUrl } from '@/lib/media-utils';
import type { Media } from '@/types/media';

interface MediaCardProps {
  media: Media;
  width?: number;
  style?: ViewStyle;
  onStatusBadgePress?: () => void;
}

export const MediaCard = React.memo(function MediaCard({
  media,
  width,
  style,
  onStatusBadgePress,
}: MediaCardProps) {
  const router = useRouter();
  const { entriesById, openQuickActions } = useCinePulse();
  const longPressedRef = useRef(false);

  const entry = entriesById[media.id];
  const posterUrl = resolveImageUrl(media.poster_path, 'w342');
  const year = getMediaYear(media.release_date);
  const starRating = entry?.rating ? (entry.rating / 2).toFixed(1) : null;
  const isLogged = entry && entry.status !== 'watchlist';
  const isWatchlisted = entry?.status === 'watchlist';

  const handlePressIn = useCallback(() => {
    longPressedRef.current = false;
  }, []);

  const handleLongPress = useCallback(() => {
    longPressedRef.current = true;
    openQuickActions(media);
  }, [media, openQuickActions]);

  const handlePress = useCallback(() => {
    if (longPressedRef.current) {
      longPressedRef.current = false;
      return;
    }
    router.push(getMediaRouteTarget(media));
  }, [media, router]);

  return (
    <Pressable
      onPressIn={handlePressIn}
      onLongPress={handleLongPress}
      delayLongPress={260}
      onPress={handlePress}
      style={({ pressed }) => [
        styles.container,
        width ? { width } : styles.fluidWidth,
        pressed && styles.pressed,
        style,
      ]}
    >
      <View style={styles.posterFrame}>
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

        {/* Top-left media type badge */}
        <View style={styles.typeChip}>
          <Text selectable={false} style={styles.typeChipText}>
            {media.media_type === 'tv' ? 'TV' : 'FILM'}
          </Text>
        </View>

        {/* Top-right user status or rating badge */}
        {(starRating || isWatchlisted || entry?.isFavorite) && (
          <View style={styles.statusCluster}>
            {entry?.isFavorite && (
              <View style={styles.favDot}>
                <Text selectable={false} style={styles.favDotText}>
                  ♥
                </Text>
              </View>
            )}
            {starRating ? (
              <View style={styles.ratingBadge}>
                <Text selectable={false} style={styles.ratingBadgeText}>
                  ★ {starRating}
                </Text>
              </View>
            ) : isWatchlisted ? (
              <View style={styles.watchlistBadge}>
                <Text selectable={false} style={styles.watchlistBadgeText}>
                  WL
                </Text>
              </View>
            ) : null}
          </View>
        )}

        {/* Optional clickable Logged pill in My List */}
        {onStatusBadgePress && isLogged && (
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              onStatusBadgePress();
            }}
            hitSlop={8}
            style={({ pressed }) => [styles.loggedPill, pressed && { opacity: 0.75 }]}
          >
            <Text selectable={false} style={styles.loggedPillText}>
              Logged
            </Text>
          </Pressable>
        )}
      </View>

      <View style={styles.meta}>
        <Text selectable={false} numberOfLines={1} style={styles.title}>
          {media.title}
        </Text>
        <View style={styles.subRow}>
          <Text selectable={false} numberOfLines={1} style={styles.subText}>
            {year || (media.media_type === 'tv' ? 'Series' : 'Film')}
          </Text>
          {media.vote_average && media.vote_average > 0 ? (
            <Text selectable={false} style={styles.tmdbScore}>
              ★ {media.vote_average.toFixed(1)}
            </Text>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  fluidWidth: {
    flex: 1,
  },
  pressed: {
    opacity: 0.84,
  },
  posterFrame: {
    width: '100%',
    aspectRatio: 2 / 3,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.border,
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
  typeChip: {
    position: 'absolute',
    top: 7,
    left: 7,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(11, 12, 16, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(244, 246, 250, 0.14)',
  },
  typeChipText: {
    color: Palette.textPrimary,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  statusCluster: {
    position: 'absolute',
    top: 7,
    right: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  favDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(11, 12, 16, 0.82)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  favDotText: {
    color: Palette.coral,
    fontSize: 11,
  },
  ratingBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(11, 12, 16, 0.85)',
    borderWidth: 1,
    borderColor: Palette.goldBorder,
  },
  ratingBadgeText: {
    color: Palette.goldLight,
    fontSize: 10,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  watchlistBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(11, 12, 16, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(124, 166, 232, 0.45)',
  },
  watchlistBadgeText: {
    color: Palette.blue,
    fontSize: 9,
    fontWeight: '700',
  },
  loggedPill: {
    position: 'absolute',
    bottom: 7,
    left: 7,
    paddingHorizontal: 8,
    paddingVertical: 3,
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
  title: {
    color: Palette.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  subText: {
    color: Palette.textSecondary,
    fontSize: 11,
  },
  tmdbScore: {
    color: Palette.goldMid,
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
