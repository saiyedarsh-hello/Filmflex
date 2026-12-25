import { Image, type ImageSource } from 'expo-image';
import React, { memo, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { fetchTrendingFeed } from '@/lib/api';
import { resolveImageUrl } from '@/lib/media-utils';
import { loadFeedCache } from '@/lib/storage';

const CARD_W = 80;
const CARD_H = 110;
const CARD_GAP = 10;
const ROW_COUNT = 6;
const LOOP_SPAN = (CARD_W + CARD_GAP) * ROW_COUNT; // 540px per loop
const RIBBON_WIDTH = LOOP_SPAN * 2; // 1080px explicit width so Android Fabric never clips

export const GALLERY_HERO_HEIGHT = 224;

interface RibbonCardItem {
  key: string;
  source: ImageSource | null;
}

/**
 * Loads cached movie & TV posters immediately (w185 for lightweight decoding),
 * then tops up silently from trending feeds if fewer than 10 unique posters exist.
 */
export function useAuthShowcasePosters(): string[] {
  const [posterUrls, setPosterUrls] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function hydrate() {
      const collected: string[] = [];
      const addFrom = (
        items: { poster_path?: string | null; backdrop_path?: string | null }[]
      ) => {
        for (const item of items) {
          const url = resolveImageUrl(item.poster_path || item.backdrop_path, 'w185');
          if (url && !collected.includes(url)) {
            collected.push(url);
            if (collected.length >= 12) break;
          }
        }
      };

      try {
        const cached = await loadFeedCache();
        if (cached) {
          addFrom(cached.popularMovies);
          if (collected.length < 12) addFrom(cached.recentMovies);
          if (collected.length < 12) addFrom(cached.popularShows);
        }
        if (active && collected.length > 0) {
          setPosterUrls([...collected]);
        }

        if (collected.length < 10) {
          const [movies, shows] = await Promise.all([
            fetchTrendingFeed('movie', 'popular', controller.signal).catch(() => []),
            fetchTrendingFeed('tv', 'popular', controller.signal).catch(() => []),
          ]);
          if (!active) return;
          addFrom(movies);
          if (collected.length < 12) addFrom(shows);
          if (collected.length > 0) {
            setPosterUrls([...collected]);
          }
        }
      } catch {
        // Silently keep ambient dark backdrop if offline before first cache.
      }
    }

    hydrate();
    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  return posterUrls;
}

/**
 * Static, GPU-cached softly blurred cinema artwork backdrop.
 * Rasterized once onto a hardware texture so scrolling ribbons & slides run at 60fps.
 */
export const AuthPosterBackdrop = memo(function AuthPosterBackdrop({
  posterUrls,
}: {
  posterUrls: string[];
}) {
  const source = useMemo<ImageSource | null>(
    () => (posterUrls[0] ? { uri: posterUrls[0] } : null),
    [posterUrls]
  );

  return (
    <View
      pointerEvents="none"
      renderToHardwareTextureAndroid
      style={styles.backdropRoot}
    >
      {source ? (
        <Image
          source={source}
          style={styles.ambientArt}
          contentFit="cover"
          blurRadius={12}
          allowDownscaling
          cachePolicy="memory-disk"
        />
      ) : null}
      <View style={styles.backdropScrim} />
    </View>
  );
});

/**
 * Dual-ribbon moving poster showcase pinned cleanly at the top of the scroll stage.
 * Uses memoized ImageSource refs, hardware-cached card crops, and tuned ribbon speed
 * to eliminate Android subpixel stepping and unnecessary re-renders during typing.
 */
export const MovingPosterGallery = memo(function MovingPosterGallery({
  posterUrls,
  expanded,
}: {
  posterUrls: string[];
  expanded: boolean;
}) {
  const visibility = useSharedValue(expanded ? 1 : 0);
  const trackLeft = useSharedValue(0);
  const trackRight = useSharedValue(-LOOP_SPAN);

  useEffect(() => {
    visibility.value = withTiming(expanded ? 1 : 0, {
      duration: 210,
      easing: Easing.out(Easing.cubic),
    });
  }, [expanded, visibility]);

  useEffect(() => {
    if (!expanded) {
      cancelAnimation(trackLeft);
      cancelAnimation(trackRight);
      return;
    }

    trackLeft.value = 0;
    trackLeft.value = withRepeat(
      withTiming(-LOOP_SPAN, {
        duration: 16000,
        easing: Easing.linear,
      }),
      -1,
      false
    );

    trackRight.value = -LOOP_SPAN;
    trackRight.value = withRepeat(
      withTiming(0, {
        duration: 19500,
        easing: Easing.linear,
      }),
      -1,
      false
    );

    return () => {
      cancelAnimation(trackLeft);
      cancelAnimation(trackRight);
    };
  }, [expanded, trackLeft, trackRight]);

  const shellAnim = useAnimatedStyle(() => ({
    opacity: visibility.value,
    transform: [{ translateY: (1 - visibility.value) * -22 }],
  }));

  const rowOneAnim = useAnimatedStyle(() => ({
    transform: [{ translateX: trackLeft.value }],
  }));

  const rowTwoAnim = useAnimatedStyle(() => ({
    transform: [{ translateX: trackRight.value }],
  }));

  const { rowA, rowB } = useMemo(() => {
    const slots = Array.from({ length: ROW_COUNT }, (_, idx) => idx);
    const buildLoop = (prefix: string, offset: number): RibbonCardItem[] => {
      const base = slots.map((idx) => {
        const uri =
          posterUrls.length > 0
            ? posterUrls[(idx + offset) % posterUrls.length]
            : null;
        return uri ? { uri } : null;
      });
      return [...base, ...base].map((source, idx) => ({
        key: `${prefix}-${idx}-${source?.uri ?? 'empty'}`,
        source,
      }));
    };
    return {
      rowA: buildLoop('a', 0),
      rowB: buildLoop(
        'b',
        Math.min(6, Math.max(1, Math.floor(posterUrls.length / 2)))
      ),
    };
  }, [posterUrls]);

  return (
    <Reanimated.View pointerEvents="none" style={[styles.galleryShell, shellAnim]}>
      <View style={styles.tiltedStage}>
        <Reanimated.View style={[styles.posterRibbon, rowOneAnim]}>
          {rowA.map((item) => (
            <View
              key={item.key}
              renderToHardwareTextureAndroid
              style={styles.posterCard}
            >
              {item.source ? (
                <Image
                  source={item.source}
                  recyclingKey={item.key}
                  style={styles.fullImage}
                  contentFit="cover"
                  allowDownscaling
                  cachePolicy="memory-disk"
                />
              ) : (
                <View style={styles.posterPlaceholder} />
              )}
            </View>
          ))}
        </Reanimated.View>

        <Reanimated.View
          style={[styles.posterRibbon, styles.posterRibbonStaggered, rowTwoAnim]}
        >
          {rowB.map((item) => (
            <View
              key={item.key}
              renderToHardwareTextureAndroid
              style={styles.posterCard}
            >
              {item.source ? (
                <Image
                  source={item.source}
                  recyclingKey={item.key}
                  style={styles.fullImage}
                  contentFit="cover"
                  allowDownscaling
                  cachePolicy="memory-disk"
                />
              ) : (
                <View style={styles.posterPlaceholder} />
              )}
            </View>
          ))}
        </Reanimated.View>
      </View>

      {/* Edge vignettes melting smoothly into obsidian */}
      <View style={styles.fadeTop} />
      <View style={styles.fadeBottom} />
    </Reanimated.View>
  );
});

const styles = StyleSheet.create({
  backdropRoot: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#090A0F',
    overflow: 'hidden',
  },
  ambientArt: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '60%',
    opacity: 0.22,
  },
  fullImage: {
    width: '100%',
    height: '100%',
  },
  backdropScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    experimental_backgroundImage:
      'linear-gradient(180deg, rgba(9, 10, 15, 0.35) 0%, rgba(9, 10, 15, 0.88) 42%, rgba(9, 10, 15, 1) 75%)',
  },
  galleryShell: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: GALLERY_HERO_HEIGHT,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  tiltedStage: {
    gap: 10,
    marginHorizontal: -24,
    transform: [{ rotate: '-3.5deg' }],
    paddingVertical: 8,
  },
  posterRibbon: {
    width: RIBBON_WIDTH,
    flexDirection: 'row',
    gap: CARD_GAP,
  },
  posterRibbonStaggered: {
    marginLeft: -40,
  },
  posterCard: {
    width: CARD_W,
    height: CARD_H,
    borderRadius: 13,
    overflow: 'hidden',
    backgroundColor: '#161A24',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  posterPlaceholder: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  fadeTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 36,
    experimental_backgroundImage:
      'linear-gradient(180deg, rgba(9, 10, 15, 0.90) 0%, rgba(9, 10, 15, 0) 100%)',
  },
  fadeBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 62,
    experimental_backgroundImage:
      'linear-gradient(0deg, rgba(9, 10, 15, 1) 0%, rgba(9, 10, 15, 0) 100%)',
  },
});
