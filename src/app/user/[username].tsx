import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackArrowIcon } from '@/components/Icons';
import { ProfileShowcaseView } from '@/components/ProfileShowcaseView';
import { Palette } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { backendFetch } from '@/lib/backend-auth';
import type { Media, UserMediaEntry } from '@/types/media';
import type { FollowStatus, UserProfile } from '@/types/social';

export default function PublicUserProfileScreen() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, requireAuth } = useAuth();

  const [targetProfile, setTargetProfile] = useState<UserProfile | null>(null);
  const [userEntries, setUserEntries] = useState<UserMediaEntry[]>([]);
  const [followStatus, setFollowStatus] = useState<FollowStatus | null>(null);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!username) {
      setIsLoading(false);
      return;
    }

    let active = true;
    const loadProfile = async () => {
      setIsLoading(true);
      const param = String(username);
      const res = await backendFetch<{
        profile: UserProfile | null;
        entries: Array<{
          media_id: string;
          media_type: 'movie' | 'tv';
          status: UserMediaEntry['status'];
          rating: number | null;
          is_favorite: boolean;
          rewatch_count: number;
          media_snapshot: Partial<Media>;
          updated_at: string;
        }>;
        followStatus: FollowStatus | null;
        followersCount: number;
        followingCount: number;
      }>(`/api/users/${encodeURIComponent(param)}`);

      if (!active) return;
      if (!res.ok || !res.data?.profile) {
        setTargetProfile(null);
        setIsLoading(false);
        return;
      }

      setTargetProfile(res.data.profile);
      setFollowStatus(res.data.followStatus ?? null);
      setFollowersCount(res.data.followersCount ?? 0);
      setFollowingCount(res.data.followingCount ?? 0);

      const mapped: UserMediaEntry[] = (res.data.entries || []).map((row) => {
        const snap = (row.media_snapshot || {}) as Partial<Media>;
        return {
          mediaId: row.media_id,
          status: row.status,
          rating: row.rating !== null && row.rating !== undefined ? Number(row.rating) : null,
          isFavorite: Boolean(row.is_favorite),
          rewatchCount: Number(row.rewatch_count || 0),
          updatedAt: row.updated_at,
          media: {
            id: snap.id || row.media_id,
            tmdb_id: snap.tmdb_id || Number(row.media_id.replace(/^(movie|tv)_/, '')) || 0,
            media_type: row.media_type,
            title: snap.title || 'Untitled',
            poster_path: snap.poster_path ?? undefined,
            backdrop_path: snap.backdrop_path ?? undefined,
            release_date: snap.release_date,
            genres: Array.isArray(snap.genres) ? snap.genres : [],
            vote_average: snap.vote_average,
          },
        };
      });
      setUserEntries(mapped);
      setIsLoading(false);
    };

    void loadProfile();
    return () => {
      active = false;
    };
  }, [user?.id, username]);

  const handleToggleFollow = async () => {
    if (!requireAuth('Sign in to follow FilmFlex members.')) return;
    if (!user?.id || !targetProfile) return;

    if (followStatus) {
      if (followStatus === 'accepted') {
        setFollowersCount((c) => Math.max(0, c - 1));
      }
      setFollowStatus(null);
      await backendFetch('/api/friends/follow', {
        method: 'POST',
        body: { targetUserId: targetProfile.id, action: 'unfollow' },
      });
    } else {
      const nextStatus: FollowStatus = targetProfile.is_public ? 'accepted' : 'pending';
      setFollowStatus(nextStatus);
      if (nextStatus === 'accepted') {
        setFollowersCount((c) => c + 1);
      }
      await backendFetch('/api/friends/follow', {
        method: 'POST',
        body: { targetUserId: targetProfile.id, action: 'follow' },
      });
    }
  };

  if (isLoading) {
    return (
      <View style={[styles.screen, styles.centered, { paddingTop: insets.top }]}>
        <ActivityIndicator color={Palette.glassInk} />
      </View>
    );
  }

  if (!targetProfile) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <View style={styles.topBar}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={10}
            style={({ pressed }) => [styles.backPill, pressed && { opacity: 0.78 }]}
          >
            <BackArrowIcon size={16} color={Palette.glassInk} />
            <Text selectable={false} style={styles.backText}>
              Back
            </Text>
          </Pressable>
        </View>
        <View style={styles.centered}>
          <Text selectable={false} style={styles.emptyText}>
            Profile not found.
          </Text>
        </View>
      </View>
    );
  }

  const isSelf = Boolean(user?.id && user.id === targetProfile.id);
  const canViewContent = isSelf || targetProfile.is_public || followStatus === 'accepted';

  return (
    <View style={styles.screen}>
      <ProfileShowcaseView
        profile={targetProfile}
        entries={userEntries}
        followersCount={followersCount}
        followingCount={followingCount}
        isSelf={isSelf}
        canViewContent={canViewContent}
        followStatus={followStatus}
        onBack={() => router.back()}
        onToggleFollow={handleToggleFollow}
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
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
    flexDirection: 'row',
    alignItems: 'center',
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
  backText: {
    color: Palette.glassInk,
    fontSize: 13,
    fontWeight: '700',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    color: Palette.textSecondary,
    fontSize: 14,
  },
});
