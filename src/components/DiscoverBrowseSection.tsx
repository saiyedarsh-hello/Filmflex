import { Image } from 'expo-image';
import React from 'react';
import {
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { MediaCard } from '@/components/MediaCard';
import { Fonts, GalleryPalette, type DiscoverGenre } from '@/constants/theme';
import { resolveImageUrl } from '@/lib/media-utils';
import type { Media } from '@/types/media';

export interface SpotifyShelfConfig {
  genre: DiscoverGenre;
  title: string;
  tag: string;
  tileLabel: string;
  color: string;
}

export const SPOTIFY_SHELVES: SpotifyShelfConfig[] = [
  {
    genre: 'Science Fiction',
    title: 'Sci-Fi & Cyberpunk',
    tag: 'FUTURE VISIONS',
    tileLabel: 'Mind-Benders',
    color: '#1E5C8A',
  },
  {
    genre: 'Thriller',
    title: 'Edge-of-Seat Thrillers',
    tag: 'HIGH TENSION',
    tileLabel: 'Thrillers',
    color: '#1A6B54',
  },
  {
    genre: 'Action',
    title: 'High-Octane Action',
    tag: 'ADRENALINE',
    tileLabel: 'Action & Fury',
    color: '#B8531E',
  },
  {
    genre: 'Animation',
    title: 'Animated Worlds',
    tag: 'VISUAL ARTISTRY',
    tileLabel: 'Animation',
    color: '#6B3FA0',
  },
  {
    genre: 'Mystery',
    title: 'Late Night Mystery',
    tag: 'WHODUNIT',
    tileLabel: 'Mystery & Noir',
    color: '#8B2635',
  },
  {
    genre: 'Comedy',
    title: 'Bright & Feel-Good',
    tag: 'LIGHTHEARTED',
    tileLabel: 'Comedy Picks',
    color: '#9A6F18',
  },
];

interface SpotifyCategoryGridProps {
  shelvesData: Record<string, Media[]>;
  onSelectGenre: (genre: DiscoverGenre) => void;
}

/**
 * 2-column Spotify-style vibrant genre cards featuring tilted movie poster art.
 */
export function SpotifyCategoryGrid({
  shelvesData,
  onSelectGenre,
}: SpotifyCategoryGridProps) {
  const rows: SpotifyShelfConfig[][] = [];
  for (let i = 0; i < SPOTIFY_SHELVES.length; i += 2) {
    rows.push(SPOTIFY_SHELVES.slice(i, i + 2));
  }

  return (
    <View style={styles.gridWrap}>
      <View style={styles.gridHeader}>
        <Text selectable={false} style={styles.gridHeading}>
          Browse by Vibe
        </Text>
        <Text selectable={false} style={styles.gridSubTag}>
          TAP A MIX
        </Text>
      </View>

      <View style={styles.gridRows}>
        {rows.map((pair) => (
          <View key={pair.map((p) => p.genre).join('-')} style={styles.tileRow}>
            {pair.map((item) => {
              const items = shelvesData[item.genre] || [];
              const previewPoster = resolveImageUrl(items[0]?.poster_path, 'w185');

              return (
                <Pressable
                  key={item.genre}
                  onPress={() => onSelectGenre(item.genre)}
                  style={({ pressed }) => [
                    styles.tileCard,
                    { backgroundColor: item.color },
                    pressed && { opacity: 0.88, transform: [{ scale: 0.97 }] },
                  ]}
                >
                  <View style={styles.tileCopy}>
                    <Text selectable={false} numberOfLines={2} style={styles.tileTitle}>
                      {item.tileLabel}
                    </Text>
                    <Text selectable={false} numberOfLines={1} style={styles.tileGenre}>
                      {item.genre}
                    </Text>
                  </View>

                  <View style={styles.tiltedArtWrap}>
                    {previewPoster ? (
                      <Image
                        source={{ uri: previewPoster }}
                        style={styles.tiltedPoster}
                        contentFit="cover"
                        cachePolicy="memory-disk"
                      />
                    ) : (
                      <View style={styles.tiltedFallback} />
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

interface DiscoverShelfRowProps {
  title: string;
  tag: string;
  items: Media[];
  onSeeAll?: () => void;
}

const ShelfSeparator = () => <View style={{ width: 12 }} />;

/**
 * Horizontal Spotify-style shelf of titles for a specific mood/category.
 */
export function DiscoverShelfRow({
  title,
  tag,
  items,
  onSeeAll,
}: DiscoverShelfRowProps) {
  if (items.length === 0) return null;

  return (
    <View style={styles.shelfSection}>
      <View style={styles.shelfHeader}>
        <View style={{ flex: 1, gap: 1 }}>
          <Text selectable={false} style={styles.shelfTag}>
            {tag}
          </Text>
          <Text selectable={false} numberOfLines={1} style={styles.shelfTitle}>
            {title}
          </Text>
        </View>
        {onSeeAll ? (
          <Pressable
            onPress={onSeeAll}
            hitSlop={8}
            style={({ pressed }) => [styles.seeAllBtn, pressed && { opacity: 0.72 }]}
          >
            <Text selectable={false} style={styles.seeAllText}>
              See all
            </Text>
          </Pressable>
        ) : null}
      </View>

      <FlatList
        data={items.slice(0, 12)}
        horizontal
        keyExtractor={(m) => `${title}-${m.id}`}
        showsHorizontalScrollIndicator={false}
        removeClippedSubviews={Platform.OS === 'android'}
        initialNumToRender={4}
        maxToRenderPerBatch={4}
        windowSize={3}
        contentContainerStyle={styles.shelfListContent}
        ItemSeparatorComponent={ShelfSeparator}
        renderItem={({ item }) => (
          <MediaCard media={item} width={132} variant="gallery" />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  gridWrap: {
    paddingHorizontal: 16,
    gap: 12,
  },
  gridHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  gridHeading: {
    color: GalleryPalette.ivory,
    fontFamily: Fonts?.serif,
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  gridSubTag: {
    color: GalleryPalette.muted,
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  gridRows: {
    gap: 10,
  },
  tileRow: {
    flexDirection: 'row',
    gap: 10,
  },
  tileCard: {
    flex: 1,
    height: 92,
    borderRadius: 16,
    padding: 13,
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'space-between',
  },
  tileCopy: {
    width: '68%',
    gap: 2,
    zIndex: 2,
  },
  tileTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    lineHeight: 19,
    letterSpacing: -0.2,
  },
  tileGenre: {
    color: 'rgba(255, 255, 255, 0.78)',
    fontSize: 10.5,
    fontWeight: '700',
  },
  tiltedArtWrap: {
    position: 'absolute',
    right: -6,
    bottom: -10,
    width: 56,
    height: 82,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: 'rgba(0, 0, 0, 0.28)',
    transform: [{ rotate: '19deg' }],
    elevation: 6,
    shadowColor: '#000000',
    shadowOffset: { width: -2, height: 3 },
    shadowOpacity: 0.45,
    shadowRadius: 6,
  },
  tiltedPoster: {
    width: '100%',
    height: '100%',
  },
  tiltedFallback: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  shelfSection: {
    gap: 11,
  },
  shelfHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    gap: 12,
  },
  shelfTag: {
    color: GalleryPalette.muted,
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  shelfTitle: {
    color: GalleryPalette.ivory,
    fontFamily: Fonts?.serif,
    fontSize: 19.5,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  seeAllBtn: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  seeAllText: {
    color: GalleryPalette.ivory,
    fontSize: 11.5,
    fontWeight: '700',
  },
  shelfListContent: {
    paddingHorizontal: 16,
  },
});
