import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/Icons';
import { Palette } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { fetchFriendsAndRecommendations } from '@/lib/friends-api';
import { triggerHaptic } from '@/lib/haptics';
import { getMediaRouteTarget, resolveImageUrl } from '@/lib/media-utils';
import { playActionPring } from '@/lib/sound';
import { loadNotifiedRecIds, saveNotifiedRecIds } from '@/lib/storage';
import type { Media } from '@/types/media';
import type { RecommendationMessage, UserProfile } from '@/types/social';

const AVATAR_TONES = [
  { bg: '#FF6B6B', ink: '#160B0D' },
  { bg: '#FFD426', ink: '#181406' },
  { bg: '#5CE6CD', ink: '#0A1E1B' },
  { bg: '#CBB8F5', ink: '#171224' },
  { bg: '#4E8BFF', ink: '#F8FAFC' },
  { bg: '#FF9B3D', ink: '#1A1108' },
];

export interface AppToastPayload {
  id: string;
  title: string;
  subtitle?: string;
  tag?: string;
  senderInitials?: string;
  toneIndex?: number;
  posterUrl?: string | null;
  onPress?: () => void;
  onPosterPress?: () => void;
}

type ToastListener = (toast: AppToastPayload | null) => void;
const toastListeners = new Set<ToastListener>();

export const AppToast = {
  show(payload: Omit<AppToastPayload, 'id'>) {
    const next: AppToastPayload = {
      ...payload,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    };
    toastListeners.forEach((l) => l(next));
  },
  dismiss() {
    toastListeners.forEach((l) => l(null));
  },
};

function snapshotToMedia(rec: RecommendationMessage): Media {
  const s = rec.media_snapshot || {};
  const parsedTmdbId =
    typeof s.tmdb_id === 'number'
      ? s.tmdb_id
      : Number(rec.media_id.replace(/^(movie|tv)_/, '')) || 0;
  return {
    id: s.id || rec.media_id,
    tmdb_id: parsedTmdbId,
    media_type: s.media_type || rec.media_type,
    title: s.title || 'Untitled',
    poster_path: s.poster_path,
    backdrop_path: s.backdrop_path,
    release_date: s.release_date,
    genres: Array.isArray(s.genres) ? s.genres : [],
    vote_average: s.vote_average,
  };
}

const DISPLAY_DURATION_MS = 5200;
const POLL_INTERVAL_MS = 18000;

export function NotificationBannerHost() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, isSignedIn } = useAuth();

  const [toast, setToast] = useState<AppToastPayload | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notifiedIdsRef = useRef<Set<string> | null>(null);
  const isCheckingRef = useRef(false);

  const translateX = useSharedValue(0);
  const translateY = useSharedValue(-130);
  const opacity = useSharedValue(0);
  const scale = useSharedValue(0.95);

  const clearAutoHide = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const hideToast = useCallback(
    (direction: 'up' | 'left' | 'right' = 'up') => {
      clearAutoHide();
      const targetX = direction === 'left' ? -420 : direction === 'right' ? 420 : 0;
      const targetY = direction === 'up' ? -130 : translateY.value;

      opacity.value = withTiming(0, { duration: 170 });
      if (direction === 'up') {
        scale.value = withTiming(0.94, { duration: 180 });
      }
      translateX.value = withTiming(targetX, {
        duration: 210,
        easing: Easing.out(Easing.cubic),
      });
      translateY.value = withTiming(
        targetY,
        { duration: 210, easing: Easing.out(Easing.cubic) },
        (finished) => {
          if (finished) {
            runOnJS(setToast)(null);
          }
        }
      );
    },
    [clearAutoHide, opacity, scale, translateX, translateY]
  );

  const scheduleAutoHide = useCallback(() => {
    clearAutoHide();
    timerRef.current = setTimeout(() => {
      hideToast('up');
    }, DISPLAY_DURATION_MS);
  }, [clearAutoHide, hideToast]);

  useEffect(() => {
    const listener: ToastListener = (next) => {
      if (!next) {
        hideToast('up');
        return;
      }
      clearAutoHide();
      setToast(next);
      translateX.value = 0;
      translateY.value = -110;
      opacity.value = 0;
      scale.value = 0.94;

      translateY.value = withSpring(0, {
        damping: 19,
        stiffness: 270,
        mass: 0.78,
      });
      opacity.value = withTiming(1, { duration: 180 });
      scale.value = withSpring(1, { damping: 18, stiffness: 280 });
      scheduleAutoHide();
    };

    toastListeners.add(listener);
    return () => {
      toastListeners.delete(listener);
      clearAutoHide();
    };
  }, [clearAutoHide, hideToast, opacity, scale, scheduleAutoHide, translateX, translateY]);

  const notifyForRecommendation = useCallback(
    (rec: RecommendationMessage, friendsList: UserProfile[]) => {
      const sender = friendsList.find((f) => f.id === rec.sender_id);
      const senderHandle = sender?.username
        ? `@${sender.username}`
        : sender?.display_name || 'A friend';
      const senderInitials = (sender?.display_name || sender?.username || 'F')
        .slice(0, 2)
        .toUpperCase();
      const toneIndex =
        rec.sender_id.split('').reduce((sum, ch) => sum + ch.charCodeAt(0), 0) %
        AVATAR_TONES.length;
      const media = snapshotToMedia(rec);
      const posterUrl = resolveImageUrl(media.poster_path, 'w185');
      const target = getMediaRouteTarget(media);

      playActionPring();
      triggerHaptic('confirm');

      AppToast.show({
        tag: `${senderHandle} recommended`,
        title: media.title,
        subtitle: 'Tap to open Friends chat',
        senderInitials,
        toneIndex,
        posterUrl,
        onPress: () => {
          router.push('/friends' as Href);
        },
        onPosterPress: () => {
          router.push(target as Href);
        },
      });
    },
    [router]
  );

  const checkRecommendations = useCallback(async () => {
    if (!isSignedIn || !user?.id || isCheckingRef.current) return;
    isCheckingRef.current = true;
    try {
      if (notifiedIdsRef.current === null) {
        const stored = await loadNotifiedRecIds(user.id);
        notifiedIdsRef.current = new Set(stored || []);
        const isFirstInstallRun = stored === null;
        const data = await fetchFriendsAndRecommendations(user.id, {
          skipNetworkFailureReport: true,
        });
        const incoming = data.recommendations.filter((r) => r.recipient_id === user.id);

        if (isFirstInstallRun) {
          const recentCutoff = Date.now() - 3 * 60 * 1000;
          const freshUnseen = incoming.filter(
            (r) => new Date(r.created_at).getTime() >= recentCutoff
          );
          for (const rec of incoming) {
            notifiedIdsRef.current.add(rec.id);
          }
          await saveNotifiedRecIds(user.id, Array.from(notifiedIdsRef.current));
          const latest = freshUnseen[freshUnseen.length - 1];
          if (latest) {
            notifyForRecommendation(latest, data.friends);
          }
          return;
        }

        const unseen = incoming.filter((r) => !notifiedIdsRef.current!.has(r.id));
        if (unseen.length > 0) {
          for (const rec of unseen) {
            notifiedIdsRef.current.add(rec.id);
          }
          await saveNotifiedRecIds(user.id, Array.from(notifiedIdsRef.current));
          notifyForRecommendation(unseen[unseen.length - 1], data.friends);
        }
        return;
      }

      const data = await fetchFriendsAndRecommendations(user.id, {
        skipNetworkFailureReport: true,
      });
      const incoming = data.recommendations.filter((r) => r.recipient_id === user.id);
      const unseen = incoming.filter((r) => !notifiedIdsRef.current!.has(r.id));
      if (unseen.length > 0) {
        for (const rec of unseen) {
          notifiedIdsRef.current.add(rec.id);
        }
        await saveNotifiedRecIds(user.id, Array.from(notifiedIdsRef.current));
        notifyForRecommendation(unseen[unseen.length - 1], data.friends);
      }
    } catch {
      // Silently ignore background poll failures
    } finally {
      isCheckingRef.current = false;
    }
  }, [isSignedIn, notifyForRecommendation, user?.id]);

  useEffect(() => {
    if (!isSignedIn || !user?.id) {
      notifiedIdsRef.current = null;
      return;
    }

    void checkRecommendations();
    const interval = setInterval(() => {
      void checkRecommendations();
    }, POLL_INTERVAL_MS);

    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void checkRecommendations();
      }
    });

    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, [checkRecommendations, isSignedIn, user?.id]);

  const panGesture = Gesture.Pan()
    .activeOffsetX([-8, 8])
    .activeOffsetY([-6, 12])
    .onBegin(() => {
      runOnJS(clearAutoHide)();
    })
    .onUpdate((e) => {
      if (Math.abs(e.translationX) >= Math.abs(e.translationY)) {
        translateX.value = e.translationX;
        translateY.value = Math.min(8, Math.max(-18, e.translationY * 0.2));
        opacity.value = Math.max(0.25, 1 - Math.abs(e.translationX) / 220);
      } else {
        translateX.value = e.translationX * 0.25;
        translateY.value = Math.min(18, e.translationY);
        if (e.translationY < 0) {
          opacity.value = Math.max(0.25, 1 - Math.abs(e.translationY) / 110);
        }
      }
    })
    .onEnd((e) => {
      if (e.translationX < -72 || e.velocityX < -520) {
        runOnJS(hideToast)('left');
        return;
      }
      if (e.translationX > 72 || e.velocityX > 520) {
        runOnJS(hideToast)('right');
        return;
      }
      if (e.translationY < -34 || e.velocityY < -440) {
        runOnJS(hideToast)('up');
        return;
      }
      translateX.value = withSpring(0, { damping: 20, stiffness: 280 });
      translateY.value = withSpring(0, { damping: 20, stiffness: 280 });
      opacity.value = withTiming(1, { duration: 150 });
      runOnJS(scheduleAutoHide)();
    });

  const cardAnimStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  if (!toast) return null;

  const tone = AVATAR_TONES[(toast.toneIndex ?? 2) % AVATAR_TONES.length];

  return (
    <View
      pointerEvents="box-none"
      style={[styles.hostOverlay, { paddingTop: Math.max(insets.top, 10) + 6 }]}
    >
      <GestureDetector gesture={panGesture}>
        <Animated.View style={[styles.cardShell, cardAnimStyle]}>
          <Pressable
            onPress={() => {
              const action = toast.onPress;
              hideToast('up');
              action?.();
            }}
            style={styles.cardBody}
          >
            {/* Sender Avatar Badge */}
            <View style={[styles.avatarCircle, { backgroundColor: tone.bg }]}>
              <Text selectable={false} style={[styles.avatarText, { color: tone.ink }]}>
                {toast.senderInitials || 'FF'}
              </Text>
              <View style={styles.sendBadge}>
                <AppIcon name="send" size={9} color={Palette.goldInk} />
              </View>
            </View>

            {/* Clean Modern Text Stack */}
            <View style={styles.textCol}>
              {toast.tag ? (
                <Text selectable={false} numberOfLines={1} style={styles.tagText}>
                  {toast.tag}
                </Text>
              ) : null}
              <Text selectable={false} numberOfLines={1} style={styles.titleText}>
                {toast.title}
              </Text>
            </View>

            {/* Tappable Poster Thumbnail */}
            {toast.posterUrl ? (
              <Pressable
                onPress={(e) => {
                  e.stopPropagation();
                  const action = toast.onPosterPress || toast.onPress;
                  hideToast('up');
                  action?.();
                }}
                hitSlop={8}
                style={styles.posterThumb}
              >
                <Image
                  source={{ uri: toast.posterUrl }}
                  style={styles.posterImg}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                />
              </Pressable>
            ) : null}
          </Pressable>

          {/* Minimal swipe pill */}
          <View style={styles.grabberRow}>
            <View style={styles.grabberPill} />
          </View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  hostOverlay: {
    position: 'absolute',
    top: 0,
    left: 16,
    right: 16,
    zIndex: 9999,
    alignItems: 'center',
  },
  cardShell: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 28,
    backgroundColor: 'rgba(17, 21, 32, 0.96)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 12 },
    elevation: 16,
  },
  cardBody: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 11,
    paddingBottom: 6,
    paddingHorizontal: 14,
    gap: 12,
  },
  avatarCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    flexShrink: 0,
  },
  avatarText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  sendBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: Palette.goldLight,
    borderWidth: 1.5,
    borderColor: '#111520',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  tagText: {
    color: Palette.goldLight,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.1,
  },
  titleText: {
    color: Palette.textPrimary,
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  posterThumb: {
    width: 32,
    height: 46,
    borderRadius: 9,
    overflow: 'hidden',
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    flexShrink: 0,
  },
  posterImg: {
    width: '100%',
    height: '100%',
  },
  grabberRow: {
    alignItems: 'center',
    paddingBottom: 6,
  },
  grabberPill: {
    width: 30,
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
});
