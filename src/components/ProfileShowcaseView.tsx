import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import React, { useMemo } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FilmingTicketCard } from '@/components/FilmingTicketCard';
import { GoldButton } from '@/components/GoldButton';
import { AppIcon, BackArrowIcon } from '@/components/Icons';
import { MediaCard } from '@/components/MediaCard';
import { Palette } from '@/constants/theme';
import { getMediaRouteTarget, resolveImageUrl } from '@/lib/media-utils';
import { MAX_SHOWCASE_MOVIES, parseShowcaseItems } from '@/lib/showcase';
import type { UserMediaEntry } from '@/types/media';
import type { FollowStatus, UserProfile } from '@/types/social';

interface ProfileShowcaseViewProps {
  profile: UserProfile;
  entries: UserMediaEntry[];
  followersCount: number;
  followingCount: number;
  isSelf: boolean;
  canViewContent: boolean;
  followStatus?: FollowStatus | null;
  pendingRequestsCount?: number;
  onBack: () => void;
  onEditProfile?: () => void;
  onOpenFriends?: () => void;
  onOpenShowcasePicker?: () => void;
  onToggleFollow?: () => void;
  onOpenSettings?: () => void;
}

export function ProfileShowcaseView({
  profile,
  entries,
  followersCount,
  followingCount,
  isSelf,
  canViewContent,
  followStatus = null,
  pendingRequestsCount = 0,
  onBack,
  onEditProfile,
  onOpenFriends,
  onOpenShowcasePicker,
  onToggleFollow,
  onOpenSettings,
}: ProfileShowcaseViewProps) {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const showcaseMovies = useMemo(
    () => parseShowcaseItems(profile.favorite_media_ids, entries),
    [entries, profile.favorite_media_ids]
  );

  const visibleEntries = useMemo(
    () => entries.filter((e) => e.status !== 'watchlist'),
    [entries]
  );

  const ratedMovies = useMemo(
    () =>
      visibleEntries
        .filter((e) => e.media.media_type === 'movie' && e.rating !== null && e.rating !== undefined)
        .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || b.updatedAt.localeCompare(a.updatedAt)),
    [visibleEntries]
  );

  const ratedShows = useMemo(
    () =>
      visibleEntries
        .filter((e) => e.media.media_type === 'tv' && e.rating !== null && e.rating !== undefined)
        .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || b.updatedAt.localeCompare(a.updatedAt)),
    [visibleEntries]
  );

  const heroSourceMedia =
    showcaseMovies[0] ||
    ratedMovies[0]?.media ||
    ratedShows[0]?.media ||
    visibleEntries[0]?.media;
  const heroBgUrl =
    resolveImageUrl(heroSourceMedia?.backdrop_path, 'w780') ||
    resolveImageUrl(heroSourceMedia?.poster_path, 'w500');

  const displayName = profile.display_name || profile.username || 'CinePulse Member';
  const usernameText = profile.username ? `@${profile.username}` : '@member';
  const initial = displayName.slice(0, 1).toUpperCase();
  const avatarUrl = resolveImageUrl(profile.avatar_url, 'w185');

  const followBtnLabel =
    followStatus === 'accepted'
      ? 'Following'
      : followStatus === 'pending'
      ? 'Requested'
      : 'Follow';
  const followBtnIcon =
    followStatus === 'accepted'
      ? 'check'
      : followStatus === 'pending'
      ? 'lock'
      : 'person_add';

  const totalRated = ratedMovies.length + ratedShows.length;

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 20) + 32 }}
    >
      {/* Hero Backdrop Header (inspired by reference profiles) */}
      <View style={styles.heroSection}>
        {heroBgUrl ? (
          <Image
            source={{ uri: heroBgUrl }}
            style={styles.heroBgImg}
            contentFit="cover"
            blurRadius={14}
            cachePolicy="memory-disk"
          />
        ) : (
          <View style={styles.heroFallbackBg} />
        )}
        <View pointerEvents="none" style={styles.heroGradientScrim} />

        {/* Floating Top Glass Controls */}
        <View
          style={[
            styles.topBar,
            { paddingTop: Math.max(insets.top, 12) + 4 },
          ]}
        >
          <Pressable
            onPress={onBack}
            hitSlop={10}
            style={({ pressed }) => [styles.circleGlassBtn, pressed && { opacity: 0.78 }]}
          >
            <BackArrowIcon size={17} color="#FFFFFF" />
          </Pressable>

          {isSelf && onOpenSettings ? (
            <Pressable
              onPress={onOpenSettings}
              hitSlop={8}
              style={({ pressed }) => [styles.circleGlassBtn, pressed && { opacity: 0.78 }]}
            >
              <AppIcon name="settings" size={18} color="#FFFFFF" />
              {pendingRequestsCount > 0 ? <View style={styles.notifDot} /> : null}
            </Pressable>
          ) : (
            <View style={{ width: 38 }} />
          )}
        </View>

        {/* Centered Profile Identity (Evelyn Smith inspired tight grouping) */}
        <View style={styles.identityCenter}>
          <View style={styles.avatarRing}>
            {avatarUrl ? (
              <Image
                source={{ uri: avatarUrl }}
                style={styles.avatarImg}
                contentFit="cover"
                cachePolicy="memory-disk"
              />
            ) : (
              <Text selectable={false} style={styles.avatarInitial}>
                {initial}
              </Text>
            )}
          </View>

          <View style={styles.nameBlock}>
            <View style={styles.nameRow}>
              <Text selectable={false} style={styles.displayName}>
                {displayName}
              </Text>
              {!profile.is_public ? (
                <AppIcon name="lock" size={14} color={Palette.textSecondary} />
              ) : null}
            </View>
            <Text selectable={false} style={styles.username}>
              {usernameText}
            </Text>
          </View>

          {/* Compact Inline Metrics (just like reference #2) */}
          <View style={styles.inlineMetricsRow}>
            <Pressable
              onPress={isSelf ? onOpenFriends : undefined}
              style={styles.inlineMetricItem}
            >
              <Text selectable={false} style={styles.inlineMetricNum}>
                {followersCount}
              </Text>
              <Text selectable={false} style={styles.inlineMetricLabel}>
                Followers
              </Text>
            </Pressable>

            <Pressable
              onPress={isSelf ? onOpenFriends : undefined}
              style={styles.inlineMetricItem}
            >
              <Text selectable={false} style={styles.inlineMetricNum}>
                {followingCount}
              </Text>
              <Text selectable={false} style={styles.inlineMetricLabel}>
                Following
              </Text>
            </Pressable>

            <View style={styles.inlineMetricItem}>
              <Text selectable={false} style={styles.inlineMetricNum}>
                {canViewContent ? totalRated : '—'}
              </Text>
              <Text selectable={false} style={styles.inlineMetricLabel}>
                Rated
              </Text>
            </View>
          </View>

          {/* Clean Centered Bio directly under stats */}
          {profile.bio ? (
            <Text selectable={false} style={styles.bioText}>
              {profile.bio}
            </Text>
          ) : isSelf && onEditProfile ? (
            <Pressable onPress={onEditProfile}>
              <Text selectable={false} style={styles.bioPlaceholder}>
                + Add a bio and favorite genres
              </Text>
            </Pressable>
          ) : null}

          {profile.favorite_genres?.length > 0 ? (
            <View style={styles.genreTagsRow}>
              {profile.favorite_genres.slice(0, 3).map((genre) => (
                <View key={genre} style={styles.vibePill}>
                  <Text selectable={false} style={styles.vibePillText}>
                    {genre}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}

          {/* Action Row */}
          <View style={styles.primaryActionsRow}>
            {isSelf ? (
              <>
                <Pressable
                  onPress={onEditProfile}
                  style={({ pressed }) => [styles.heroWhitePillBtn, pressed && { opacity: 0.85 }]}
                >
                  <AppIcon name="edit" size={15} color="#121318" />
                  <Text selectable={false} style={styles.heroWhitePillText}>
                    Edit Profile
                  </Text>
                </Pressable>
                {onOpenFriends ? (
                  <Pressable
                    onPress={onOpenFriends}
                    style={({ pressed }) => [styles.heroCircleSideBtn, pressed && { opacity: 0.8 }]}
                  >
                    <AppIcon name="people" size={18} color="#FFFFFF" />
                    {pendingRequestsCount > 0 ? <View style={styles.notifDot} /> : null}
                  </Pressable>
                ) : null}
              </>
            ) : (
              <GoldButton
                label={followBtnLabel}
                icon={followBtnIcon}
                onPress={onToggleFollow || (() => {})}
                style={{ flex: 1 }}
              />
            )}
          </View>

          {isSelf && pendingRequestsCount > 0 && onOpenFriends ? (
            <Pressable
              onPress={onOpenFriends}
              style={({ pressed }) => [styles.pendingBanner, pressed && { opacity: 0.8 }]}
            >
              <AppIcon name="person_add" size={14} color={Palette.goldLight} />
              <Text selectable={false} style={styles.pendingBannerText}>
                {pendingRequestsCount} pending follow{' '}
                {pendingRequestsCount === 1 ? 'request' : 'requests'} · Tap to review
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Content Below Hero */}
      {!canViewContent ? (
        <View style={styles.contentWrap}>
          <View style={styles.privateBox}>
            <View style={styles.privateIconWrap}>
              <AppIcon name="lock" size={22} color={Palette.goldLight} />
            </View>
            <Text selectable={false} style={styles.privateTitle}>
              This Account is Private
            </Text>
            <Text selectable={false} style={styles.privateSub}>
              {followStatus === 'pending'
                ? `Follow request sent. Once ${usernameText} accepts, you can view their showcase and rated movies & shows.`
                : `Send a follow request to see ${usernameText}'s 5-movie showcase and rated movies & shows.`}
            </Text>
          </View>
        </View>
      ) : (
        <View style={styles.contentWrap}>
          {/* 1. Your Showcase (5 Favorite Movies) */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleGroup}>
                <View style={styles.accentBar} />
                <Text selectable={false} style={styles.sectionTitle}>
                  {isSelf ? 'Your Showcase' : 'Showcase'}
                </Text>
              </View>
              {isSelf && onOpenShowcasePicker ? (
                <Pressable
                  onPress={onOpenShowcasePicker}
                  hitSlop={8}
                  style={({ pressed }) => [styles.editPill, pressed && { opacity: 0.78 }]}
                >
                  <AppIcon name="edit" size={12} color={Palette.glassInk} />
                  <Text selectable={false} style={styles.editPillText}>
                    Pick 5 ({showcaseMovies.length}/5)
                  </Text>
                </Pressable>
              ) : (
                <Text selectable={false} style={styles.countMeta}>
                  {showcaseMovies.length}/5 films
                </Text>
              )}
            </View>

            {showcaseMovies.length === 0 ? (
              <FilmingTicketCard
                interactive={Boolean(isSelf && onOpenShowcasePicker)}
                onPress={onOpenShowcasePicker}
              />
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.horizontalStrip}
              >
                {(isSelf ? [0, 1, 2, 3, 4] : showcaseMovies.map((_, idx) => idx)).map((idx) => {
                  const movie = showcaseMovies[idx];
                  if (!movie) {
                    return (
                      <Pressable
                        key={`empty-${idx}`}
                        onPress={onOpenShowcasePicker}
                        style={({ pressed }) => [styles.emptyShowcaseSlot, pressed && { opacity: 0.78 }]}
                      >
                        <AppIcon name="add" size={20} color={Palette.textSecondary} />
                        <Text selectable={false} style={styles.emptySlotText}>
                          Pick #{idx + 1}
                        </Text>
                      </Pressable>
                    );
                  }

                  const poster = resolveImageUrl(movie.poster_path, 'w342');
                  return (
                    <Pressable
                      key={movie.id}
                      onPress={() => router.push(getMediaRouteTarget(movie))}
                      style={({ pressed }) => [styles.showcaseCard, pressed && { opacity: 0.86 }]}
                    >
                      <View style={styles.showcasePosterFrame}>
                        {poster ? (
                          <Image
                            source={{ uri: poster }}
                            style={styles.showcasePosterImg}
                            contentFit="cover"
                            cachePolicy="memory-disk"
                          />
                        ) : (
                          <View style={styles.showcaseFallback}>
                            <Text selectable={false} style={styles.showcaseFallbackLetter}>
                              {movie.title.slice(0, 1).toUpperCase()}
                            </Text>
                          </View>
                        )}
                      </View>
                      <Text selectable={false} numberOfLines={1} style={styles.showcaseTitle}>
                        {movie.title}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
          </View>

          {/* 2. Rated Movies (One Horizontal Row, hidden when empty) */}
          {ratedMovies.length > 0 ? (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionTitleGroup}>
                  <View style={styles.accentBar} />
                  <Text selectable={false} style={styles.sectionTitle}>
                    Rated Movies
                  </Text>
                </View>
                <View style={styles.countPill}>
                  <Text selectable={false} style={styles.countPillText}>
                    {ratedMovies.length}
                  </Text>
                </View>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.horizontalStrip}
              >
                {ratedMovies.map((entry) => (
                  <MediaCard key={entry.mediaId} media={entry.media} width={128} />
                ))}
              </ScrollView>
            </View>
          ) : null}

          {/* 3. Rated Shows (One Horizontal Row, hidden when empty) */}
          {ratedShows.length > 0 ? (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionTitleGroup}>
                  <View style={[styles.accentBar, { backgroundColor: Palette.blue }]} />
                  <Text selectable={false} style={styles.sectionTitle}>
                    Rated Shows
                  </Text>
                </View>
                <View style={styles.countPill}>
                  <Text selectable={false} style={styles.countPillText}>
                    {ratedShows.length}
                  </Text>
                </View>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.horizontalStrip}
              >
                {ratedShows.map((entry) => (
                  <MediaCard key={entry.mediaId} media={entry.media} width={128} />
                ))}
              </ScrollView>
            </View>
          ) : null}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  heroSection: {
    position: 'relative',
    overflow: 'hidden',
    paddingBottom: 18,
  },
  heroBgImg: {
    ...StyleSheet.absoluteFill,
    opacity: 0.7,
    transform: [{ scale: 1.08 }],
  },
  heroFallbackBg: {
    ...StyleSheet.absoluteFill,
    experimental_backgroundImage:
      'linear-gradient(180deg, #1E2538 0%, #121622 65%, #0B0C10 100%)',
  },
  heroGradientScrim: {
    ...StyleSheet.absoluteFill,
    experimental_backgroundImage:
      'linear-gradient(180deg, rgba(11,12,16,0.34) 0%, rgba(11,12,16,0.74) 55%, #0B0C10 100%)',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  topRightBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  circleGlassBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(18, 22, 32, 0.72)',
    experimental_backgroundImage: Palette.glassGradient,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifDot: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: Palette.goldLight,
  },
  identityCenter: {
    alignItems: 'center',
    paddingHorizontal: 20,
    gap: 10,
    marginTop: 2,
  },
  avatarRing: {
    width: 86,
    height: 86,
    borderRadius: 43,
    overflow: 'hidden',
    backgroundColor: 'rgba(22, 26, 38, 0.92)',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.52)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  avatarInitial: {
    color: Palette.goldLight,
    fontSize: 32,
    fontWeight: '900',
  },
  nameBlock: {
    alignItems: 'center',
    gap: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  displayName: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: -0.35,
    textAlign: 'center',
  },
  username: {
    color: 'rgba(244, 246, 250, 0.65)',
    fontSize: 12.5,
    fontWeight: '600',
  },
  inlineMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    marginTop: 2,
  },
  inlineMetricItem: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 5,
  },
  inlineMetricNum: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  inlineMetricLabel: {
    color: 'rgba(244, 246, 250, 0.68)',
    fontSize: 13,
    fontWeight: '500',
  },
  bioText: {
    color: 'rgba(244, 246, 250, 0.78)',
    fontSize: 13.5,
    lineHeight: 19,
    textAlign: 'center',
    maxWidth: '88%',
  },
  bioPlaceholder: {
    color: Palette.textSecondary,
    fontSize: 12.5,
    textAlign: 'center',
  },
  genreTagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
    marginTop: 2,
  },
  vibePill: {
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.11)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.20)',
  },
  vibePillText: {
    color: '#F4F6FA',
    fontSize: 11,
    fontWeight: '700',
  },
  primaryActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    marginTop: 6,
  },
  heroWhitePillBtn: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    backgroundColor: '#F4F6FA',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  heroWhitePillText: {
    color: '#121318',
    fontSize: 14,
    fontWeight: '800',
  },
  heroCircleSideBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.13)',
    experimental_backgroundImage:
      'linear-gradient(145deg, rgba(255, 255, 255, 0.2) 0%, rgba(255, 255, 255, 0.06) 100%)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingBanner: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  pendingBannerText: {
    color: Palette.goldLight,
    fontSize: 12,
    fontWeight: '700',
  },
  contentWrap: {
    gap: 24,
    paddingTop: 6,
  },
  section: {
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  sectionTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  accentBar: {
    width: 3.5,
    height: 16,
    borderRadius: 2,
    backgroundColor: Palette.goldLight,
  },
  sectionTitle: {
    color: Palette.textPrimary,
    fontSize: 17.5,
    fontWeight: '800',
    letterSpacing: -0.25,
  },
  editPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: Palette.glassBg,
    experimental_backgroundImage: Palette.glassGradient,
    borderWidth: 1,
    borderColor: Palette.glassBorder,
  },
  editPillText: {
    color: Palette.glassInk,
    fontSize: 11.5,
    fontWeight: '700',
  },
  countMeta: {
    color: Palette.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  countPill: {
    minWidth: 28,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: Palette.glassBg,
    borderWidth: 1,
    borderColor: Palette.glassBorder,
    alignItems: 'center',
  },
  countPillText: {
    color: Palette.glassInk,
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  horizontalStrip: {
    paddingHorizontal: 16,
    gap: 12,
  },
  showcaseCard: {
    width: 108,
    gap: 6,
  },
  showcasePosterFrame: {
    width: '100%',
    aspectRatio: 2 / 3,
    borderRadius: 15,
    overflow: 'hidden',
    backgroundColor: Palette.cardElevated,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  showcasePosterImg: {
    width: '100%',
    height: '100%',
  },
  showcaseFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  showcaseFallbackLetter: {
    color: Palette.textMuted,
    fontSize: 22,
    fontWeight: '800',
  },
  showcaseTitle: {
    color: Palette.textPrimary,
    fontSize: 12,
    fontWeight: '700',
  },
  emptyShowcaseSlot: {
    width: 108,
    aspectRatio: 2 / 3,
    borderRadius: 15,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Palette.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  emptySlotText: {
    color: Palette.textSecondary,
    fontSize: 11.5,
    fontWeight: '700',
  },
  emptyRowCard: {
    marginHorizontal: 16,
    padding: 16,
    borderRadius: 16,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  emptyRowText: {
    color: Palette.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  privateBox: {
    marginHorizontal: 16,
    marginTop: 8,
    padding: 24,
    borderRadius: 22,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.glassBorder,
    alignItems: 'center',
    gap: 10,
  },
  privateIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Palette.glassBg,
    borderWidth: 1,
    borderColor: Palette.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  privateTitle: {
    color: Palette.textPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
  privateSub: {
    color: Palette.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
});
