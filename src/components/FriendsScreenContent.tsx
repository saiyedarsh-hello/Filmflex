import { Image } from 'expo-image';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FriendsDoodleIcon } from '@/components/FriendsDoodleIcon';
import { GoldButton } from '@/components/GoldButton';
import { AppIcon, BackArrowIcon, CloseIcon, SearchIcon } from '@/components/Icons';
import { SignInGateCard } from '@/components/SignInGateCard';
import { FLOATING_BAR_CLEARANCE, Palette } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useModalTransition } from '@/hooks/useModalTransition';
import { useOnTabRepress } from '@/hooks/useOnTabRepress';
import { backendFetch } from '@/lib/backend-auth';
import { fetchFriendsAndRecommendations } from '@/lib/friends-api';
import { triggerHaptic } from '@/lib/haptics';
import { getMediaRouteTarget, getMediaYear, resolveImageUrl } from '@/lib/media-utils';
import { playActionPring } from '@/lib/sound';
import { loadSeenRecCounts, saveSeenRecCounts } from '@/lib/storage';
import type { Media } from '@/types/media';
import type {
  FollowRequestItem,
  FollowStatus,
  RecommendationMessage,
  UserProfile,
} from '@/types/social';

const AVATAR_TONES = [
  { bg: '#FF6B6B', ink: '#160B0D' }, // Coral punch
  { bg: '#FFD426', ink: '#181406' }, // Sunny yellow
  { bg: '#5CE6CD', ink: '#0A1E1B' }, // Electric mint
  { bg: '#CBB8F5', ink: '#171224' }, // Lavender pop
  { bg: '#4E8BFF', ink: '#F8FAFC' }, // Cobalt blue
  { bg: '#FF9B3D', ink: '#1A1108' }, // Tangerine
];

const CHAT_BUBBLE_PALETTES = [
  { bg: '#FFD426', ink: '#161306', meta: 'rgba(22, 19, 6, 0.68)' },
  { bg: '#5CE6CD', ink: '#081B18', meta: 'rgba(8, 27, 24, 0.68)' },
  { bg: '#FF9B3D', ink: '#1A1006', meta: 'rgba(26, 16, 6, 0.68)' },
  { bg: '#CBB8F5', ink: '#161022', meta: 'rgba(22, 16, 34, 0.68)' },
  { bg: '#FF6B6B', ink: '#180B0C', meta: 'rgba(24, 11, 12, 0.72)' },
];

const MY_BUBBLE_PALETTE = {
  bg: '#3B82F6',
  ink: '#FFFFFF',
  meta: 'rgba(255, 255, 255, 0.78)',
};

function snapshotToRouteMedia(rec: RecommendationMessage): Media {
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

function formatShortTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

interface FriendsScreenContentProps {
  isTab?: boolean;
}

export function FriendsScreenContent({ isTab = false }: FriendsScreenContentProps) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { width: screenWidth } = useWindowDimensions();
  const { user, isSignedIn } = useAuth();

  const [friends, setFriends] = useState<UserProfile[]>([]);
  const [recommendations, setRecommendations] = useState<RecommendationMessage[]>([]);
  const [seenCounts, setSeenCounts] = useState<Record<string, number>>({});
  const [followStatusById, setFollowStatusById] = useState<Record<string, FollowStatus>>({});
  const [incomingRequests, setIncomingRequests] = useState<FollowRequestItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [requestsExpanded, setRequestsExpanded] = useState(false);

  // Add Friend Instagram-style username search modal
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<UserProfile[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const addTransition = useModalTransition(addModalOpen, 28);

  // 1-to-1 Recommendations Chat modal when tapping a friend bubble
  const [chatFriend, setChatFriend] = useState<UserProfile | null>(null);
  const chatTransition = useModalTransition(Boolean(chatFriend), 28);
  const friendsListRef = useRef<FlatList<UserProfile>>(null);

  useOnTabRepress(() => {
    if (!isTab) return;
    setChatFriend(null);
    setAddModalOpen(false);
    setRequestsExpanded(false);
    friendsListRef.current?.scrollToOffset({ offset: 0, animated: true });
  });

  const circleTileWidth = Math.floor((screenWidth - 32 - 36) / 4);
  const circleDiameter = Math.min(72, Math.max(56, circleTileWidth - 4));

  const loadData = useCallback(async () => {
    if (!user?.id) return;
    setIsLoading(true);
    try {
      const [data, storedSeen] = await Promise.all([
        fetchFriendsAndRecommendations(user.id),
        loadSeenRecCounts(user.id),
      ]);
      setFriends(data.friends);
      setRecommendations(data.recommendations);
      setFollowStatusById(data.followStatusById);
      setIncomingRequests(data.incomingRequests);
      setSeenCounts(storedSeen);
    } finally {
      setIsLoading(false);
    }
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      if (isSignedIn) {
        void loadData();
      }
    }, [isSignedIn, loadData])
  );

  // Group recommendations by friend user ID
  const recsByFriendId = useMemo(() => {
    const map: Record<string, RecommendationMessage[]> = {};
    if (!user?.id) return map;
    for (const rec of recommendations) {
      const otherId = rec.sender_id === user.id ? rec.recipient_id : rec.sender_id;
      if (!map[otherId]) map[otherId] = [];
      map[otherId].push(rec);
    }
    return map;
  }, [recommendations, user?.id]);

  const chatMessages = useMemo(
    () => (chatFriend ? recsByFriendId[chatFriend.id] || [] : []),
    [chatFriend, recsByFriendId]
  );

  // Keep active open chat marked as seen so count never reappears for opened messages
  useEffect(() => {
    if (!chatFriend || !user?.id) return;
    const total = chatMessages.length;
    if ((seenCounts[chatFriend.id] ?? 0) < total) {
      const next = { ...seenCounts, [chatFriend.id]: total };
      setSeenCounts(next);
      void saveSeenRecCounts(user.id, next);
    }
  }, [chatFriend, chatMessages.length, seenCounts, user?.id]);

  // Instagram-style username search: NEVER show users until user types a search query
  useEffect(() => {
    if (!addModalOpen || !isSignedIn || !user?.id) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    const cleanQuery = searchQuery.trim().replace(/^@+/, '').toLowerCase();
    if (!cleanQuery) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    let active = true;
    setIsSearching(true);

    const timer = setTimeout(async () => {
      try {
        const res = await backendFetch<{ results?: UserProfile[] }>(
          `/api/users/search?q=${encodeURIComponent(cleanQuery)}`
        );
        if (!active) return;
        setSearchResults(res.ok && res.data?.results ? res.data.results : []);
      } finally {
        if (active) setIsSearching(false);
      }
    }, 240);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [addModalOpen, isSignedIn, searchQuery, user?.id]);

  const handleOpenAddModal = () => {
    triggerHaptic('tap');
    setSearchQuery('');
    setSearchResults([]);
    setAddModalOpen(true);
  };

  const handleCloseAddModal = () => {
    addTransition.animateClose(() => setAddModalOpen(false));
  };

  const handleOpenChat = (friend: UserProfile) => {
    triggerHaptic('tap');
    const total = (recsByFriendId[friend.id] || []).length;
    if (user?.id && (seenCounts[friend.id] ?? 0) < total) {
      const next = { ...seenCounts, [friend.id]: total };
      setSeenCounts(next);
      void saveSeenRecCounts(user.id, next);
    }
    setChatFriend(friend);
  };

  const handleCloseChat = () => {
    chatTransition.animateClose(() => setChatFriend(null));
  };

  const handleToggleFollow = async (targetUser: UserProfile) => {
    if (!user?.id) return;
    triggerHaptic('confirm');
    const currentStatus = followStatusById[targetUser.id];

    if (currentStatus) {
      setFollowStatusById((prev) => {
        const next = { ...prev };
        delete next[targetUser.id];
        return next;
      });
      setFriends((prev) => prev.filter((p) => p.id !== targetUser.id));
      await backendFetch('/api/friends/follow', {
        method: 'POST',
        body: { targetUserId: targetUser.id, action: 'unfollow' },
      });
    } else {
      const nextStatus: FollowStatus = targetUser.is_public ? 'accepted' : 'pending';
      setFollowStatusById((prev) => ({ ...prev, [targetUser.id]: nextStatus }));
      if (nextStatus === 'accepted') {
        setFriends((prev) =>
          prev.some((f) => f.id === targetUser.id) ? prev : [targetUser, ...prev]
        );
      }
      await backendFetch('/api/friends/follow', {
        method: 'POST',
        body: { targetUserId: targetUser.id, action: 'follow' },
      });
      playActionPring();
    }
  };

  const handleAcceptRequest = async (req: FollowRequestItem) => {
    if (!user?.id) return;
    triggerHaptic('confirm');
    playActionPring();
    setIncomingRequests((prev) => prev.filter((r) => r.follower_id !== req.follower_id));
    setFriends((prev) =>
      prev.some((f) => f.id === req.profile.id) ? prev : [req.profile, ...prev]
    );
    await backendFetch('/api/friends/follow', {
      method: 'POST',
      body: { targetUserId: req.follower_id, action: 'accept' },
    });
  };

  const handleDeclineRequest = async (req: FollowRequestItem) => {
    if (!user?.id) return;
    triggerHaptic('tap');
    setIncomingRequests((prev) => prev.filter((r) => r.follower_id !== req.follower_id));
    await backendFetch('/api/friends/follow', {
      method: 'POST',
      body: { targetUserId: req.follower_id, action: 'decline' },
    });
  };

  const openProfileFromSearch = (targetUser: UserProfile) => {
    const targetParam = targetUser.username || targetUser.id;
    addTransition.animateClose(() => {
      setAddModalOpen(false);
      router.push(`/user/${encodeURIComponent(targetParam)}` as Href);
    });
  };

  const openProfileFromChat = (targetUser: UserProfile) => {
    const targetParam = targetUser.username || targetUser.id;
    chatTransition.animateClose(() => {
      setChatFriend(null);
      router.push(`/user/${encodeURIComponent(targetParam)}` as Href);
    });
  };

  const openMediaFromChat = (rec: RecommendationMessage) => {
    const media = snapshotToRouteMedia(rec);
    chatTransition.animateClose(() => {
      setChatFriend(null);
      router.push(getMediaRouteTarget(media));
    });
  };

  const renderFriendTile = ({ item, index }: { item: UserProfile; index: number }) => {
    const tone = AVATAR_TONES[index % AVATAR_TONES.length];
    const name = item.display_name || item.username || 'Friend';
    const firstName = name.split(' ')[0];
    const handle = item.username ? `@${item.username}` : 'Member';
    const avatarUrl = resolveImageUrl(item.avatar_url, 'w185');
    const initial = name.slice(0, 1).toUpperCase();
    const totalRecs = (recsByFriendId[item.id] || []).length;
    const unseenCount = Math.max(0, totalRecs - (seenCounts[item.id] ?? 0));

    return (
      <Pressable
        onPress={() => handleOpenChat(item)}
        style={({ pressed }) => [
          styles.friendTile,
          { width: circleTileWidth },
          pressed && { opacity: 0.78 },
        ]}
      >
        <View
          style={[
            styles.circleWrap,
            {
              width: circleDiameter,
              height: circleDiameter,
              borderRadius: circleDiameter / 2,
              backgroundColor: tone.bg,
            },
          ]}
        >
          {avatarUrl ? (
            <Image
              source={{ uri: avatarUrl }}
              style={styles.circleImg}
              contentFit="cover"
              cachePolicy="memory-disk"
            />
          ) : (
            <Text selectable={false} style={[styles.circleInitial, { color: tone.ink }]}>
              {initial}
            </Text>
          )}

          {unseenCount > 0 ? (
            <View style={styles.recCountBadge}>
              <Text selectable={false} style={styles.recCountBadgeText}>
                {unseenCount > 9 ? '9+' : unseenCount}
              </Text>
            </View>
          ) : null}
        </View>

        <Text selectable={false} numberOfLines={1} style={styles.friendName}>
          {firstName}
        </Text>
        <Text selectable={false} numberOfLines={1} style={styles.friendSub}>
          {handle}
        </Text>
      </Pressable>
    );
  };

  const renderSearchMatchRow = ({ item, index }: { item: UserProfile; index: number }) => {
    const tone = AVATAR_TONES[index % AVATAR_TONES.length];
    const status = followStatusById[item.id];
    const name = item.display_name || item.username || 'Member';
    const initial = name.slice(0, 1).toUpperCase();
    const avatarUrl = resolveImageUrl(item.avatar_url, 'w185');
    const btnLabel =
      status === 'accepted'
        ? 'Following'
        : status === 'pending'
        ? 'Requested'
        : 'Follow';
    const btnIcon = status === 'accepted' ? 'check' : status === 'pending' ? 'lock' : 'person_add';

    return (
      <Pressable
        onPress={() => openProfileFromSearch(item)}
        style={({ pressed }) => [styles.personRow, pressed && { opacity: 0.82 }]}
      >
        <View style={[styles.searchAvatar, { backgroundColor: tone.bg }]}>
          {avatarUrl ? (
            <Image
              source={{ uri: avatarUrl }}
              style={styles.circleImg}
              contentFit="cover"
              cachePolicy="memory-disk"
            />
          ) : (
            <Text selectable={false} style={[styles.searchAvatarLetter, { color: tone.ink }]}>
              {initial}
            </Text>
          )}
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <View style={styles.nameRow}>
            <Text selectable={false} numberOfLines={1} style={styles.personId}>
              @{item.username}
            </Text>
            {!item.is_public ? (
              <AppIcon name="lock" size={12} color={Palette.textSecondary} />
            ) : null}
          </View>
          {item.display_name ? (
            <Text selectable={false} numberOfLines={1} style={styles.personSub}>
              {item.display_name}
            </Text>
          ) : null}
        </View>
        <GoldButton
          label={btnLabel}
          icon={btnIcon}
          compact
          onPress={() => handleToggleFollow(item)}
        />
      </Pressable>
    );
  };

  const renderRequestRow = (req: FollowRequestItem) => {
    const p = req.profile;
    const name = p.display_name || p.username || 'Member';
    const initial = name.slice(0, 1).toUpperCase();

    return (
      <View key={req.follower_id} style={styles.requestRow}>
        <View style={styles.requestAvatar}>
          <Text selectable={false} style={styles.requestAvatarLetter}>
            {initial}
          </Text>
        </View>
        <View style={{ flex: 1, gap: 1 }}>
          <Text selectable={false} numberOfLines={1} style={styles.personId}>
            @{p.username || 'user'}
          </Text>
          <Text selectable={false} numberOfLines={1} style={styles.personSub}>
            {name} wants to connect
          </Text>
        </View>
        <View style={styles.reqActions}>
          <GoldButton
            label="Accept"
            icon="check"
            compact
            onPress={() => handleAcceptRequest(req)}
          />
          <Pressable
            onPress={() => handleDeclineRequest(req)}
            hitSlop={6}
            style={styles.declineBtn}
          >
            <CloseIcon size={14} color={Palette.coral} />
          </Pressable>
        </View>
      </View>
    );
  };

  const trimmedQuery = searchQuery.trim().replace(/^@+/, '');
  const fabBottom = isTab
    ? insets.bottom + FLOATING_BAR_CLEARANCE + 10
    : Math.max(insets.bottom, 16) + 16;

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View pointerEvents="none" style={styles.ambientGlow} />

      {/* Clean Header (no top-right Add Friend button) */}
      <View style={styles.headerBlock}>
        {isTab ? (
          <View style={styles.headerTop}>
            <View style={styles.titleRow}>
              <View style={styles.accentBar} />
              <Text selectable={false} style={styles.heading}>
                Friends
              </Text>
            </View>
            <Text selectable={false} style={styles.countText}>
              {isSignedIn
                ? `${friends.length} ${friends.length === 1 ? 'friend' : 'friends'}`
                : 'Sign in required'}
            </Text>
          </View>
        ) : (
          <View style={styles.headerTop}>
            <Pressable
              onPress={() => router.back()}
              hitSlop={10}
              style={({ pressed }) => [styles.backPill, pressed && { opacity: 0.78 }]}
            >
              <BackArrowIcon size={16} color={Palette.glassInk} />
            </Pressable>
            <Text selectable={false} style={styles.heading}>
              Friends
            </Text>
            <View style={{ width: 38 }} />
          </View>
        )}
      </View>

      {!isSignedIn ? (
        <View
          style={[
            styles.gateWrap,
            {
              paddingBottom: isTab
                ? insets.bottom + FLOATING_BAR_CLEARANCE * 0.65
                : Math.max(insets.bottom, 24),
            },
          ]}
        >
          <SignInGateCard
            doodle="friends"
            title="Pull Up Two Seats"
            subtitle="Movies hit different together — sign in to add your crew by @username and swap late-night film picks."
            reason="Sign in to add friends and trade recommendations."
          />
        </View>
      ) : (
        <>
          {/* Incoming Follow Requests Banner */}
          {incomingRequests.length > 0 ? (
            <View style={styles.requestsBannerWrap}>
              <Pressable
                onPress={() => setRequestsExpanded((prev) => !prev)}
                style={styles.requestsBanner}
              >
                <View style={styles.requestsBadge}>
                  <Text selectable={false} style={styles.requestsBadgeText}>
                    {incomingRequests.length}
                  </Text>
                </View>
                <Text selectable={false} style={styles.requestsBannerText}>
                  Follow {incomingRequests.length === 1 ? 'Request' : 'Requests'}
                </Text>
                <AppIcon name="chevron_right" size={16} color={Palette.textSecondary} />
              </Pressable>
              {requestsExpanded ? (
                <View style={styles.requestsList}>
                  {incomingRequests.map(renderRequestRow)}
                </View>
              ) : null}
            </View>
          ) : null}

          {isLoading && friends.length === 0 ? (
            <View style={styles.centered}>
              <ActivityIndicator color={Palette.goldLight} />
            </View>
          ) : friends.length === 0 ? (
            <View
              style={[
                styles.emptyPage,
                {
                  paddingBottom: isTab
                    ? insets.bottom + FLOATING_BAR_CLEARANCE * 0.6
                    : Math.max(insets.bottom, 24) + 32,
                },
              ]}
            >
              <FriendsDoodleIcon />

              <View style={styles.emptyTextBlock}>
                <Text selectable={false} style={styles.emptyHeadline}>
                  Solo Screening
                </Text>
                <Text selectable={false} style={styles.emptyCopy}>
                  Your row of seats is wide open — tap the Add Friend bubble to find friends by @username.
                </Text>
              </View>

              <GoldButton
                label="Add Friend"
                icon="person_add"
                onPress={handleOpenAddModal}
                style={styles.emptyCtaBtn}
              />
            </View>
          ) : (
            <FlatList
              ref={friendsListRef}
              data={friends}
              keyExtractor={(item) => item.id}
              numColumns={4}
              renderItem={renderFriendTile}
              showsVerticalScrollIndicator={false}
              columnWrapperStyle={styles.gridRow}
              contentContainerStyle={[
                styles.gridContent,
                {
                  paddingBottom: isTab
                    ? insets.bottom + FLOATING_BAR_CLEARANCE + 82
                    : Math.max(insets.bottom, 20) + 92,
                },
              ]}
            />
          )}

          {/* Bottom-Right Floating Add Friend Bubble */}
          <Pressable
            onPress={handleOpenAddModal}
            accessibilityRole="button"
            accessibilityLabel="Add Friend"
            hitSlop={8}
            style={({ pressed }) => [
              styles.addFabBubble,
              { bottom: fabBottom },
              pressed && { transform: [{ scale: 0.94 }], opacity: 0.85 },
            ]}
          >
            <AppIcon name="person_add" size={23} color="#FFFFFF" />
          </Pressable>
        </>
      )}

      {/* Instagram-style Add Friend Username Search Modal */}
      {addTransition.rendered ? (
        <Modal
          visible={addTransition.rendered}
          transparent
          animationType="none"
          statusBarTranslucent
          onRequestClose={handleCloseAddModal}
        >
          <View style={styles.modalHost}>
            <Animated.View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFill,
                styles.modalCanvasLayer,
                { opacity: addTransition.opacity },
              ]}
            />
            <Animated.View
              style={[
                styles.modalHost,
                {
                  paddingTop: Math.max(insets.top, 14),
                  opacity: addTransition.opacity,
                  transform: [{ translateY: addTransition.translateY }],
                },
              ]}
            >
              <View style={styles.modalHeader}>
                <View style={{ flex: 1 }}>
                  <Text selectable={false} style={styles.modalTitle}>
                    Add Friend
                  </Text>
                  <Text selectable={false} style={styles.modalSub}>
                    Search by exact or matching @username
                  </Text>
                </View>
                <Pressable
                  onPress={handleCloseAddModal}
                  hitSlop={10}
                  style={styles.modalCloseBtn}
                >
                  <CloseIcon size={18} color={Palette.glassInk} />
                </Pressable>
              </View>

              <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={{ flex: 1 }}
              >
                <View style={styles.searchWrap}>
                  <View style={styles.searchBox}>
                    <SearchIcon size={17} color={Palette.textSecondary} />
                    <TextInput
                      value={searchQuery}
                      onChangeText={setSearchQuery}
                      placeholder="Type @username..."
                      placeholderTextColor={Palette.textMuted}
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoFocus
                      returnKeyType="search"
                      style={styles.searchInput}
                    />
                    {searchQuery.length > 0 ? (
                      <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
                        <CloseIcon size={15} color={Palette.textSecondary} />
                      </Pressable>
                    ) : null}
                  </View>
                </View>

                {!trimmedQuery ? (
                  <View style={styles.searchPromptState}>
                    <View style={styles.atIconRing}>
                      <Text selectable={false} style={styles.atGlyph}>
                        @
                      </Text>
                    </View>
                    <Text selectable={false} style={styles.searchPromptTitle}>
                      Search a Friend&apos;s ID
                    </Text>
                    <Text selectable={false} style={styles.searchPromptCopy}>
                      Accounts stay private until you type a matching @username.
                    </Text>
                  </View>
                ) : isSearching ? (
                  <View style={styles.centered}>
                    <ActivityIndicator color={Palette.goldLight} />
                  </View>
                ) : (
                  <FlatList
                    data={searchResults}
                    keyExtractor={(item) => item.id}
                    renderItem={renderSearchMatchRow}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={[
                      styles.searchResultsList,
                      { paddingBottom: Math.max(insets.bottom, 20) + 20 },
                    ]}
                    ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
                    ListEmptyComponent={
                      <View style={styles.searchPromptState}>
                        <Text selectable={false} style={styles.searchPromptTitle}>
                          No Matching ID
                        </Text>
                        <Text selectable={false} style={styles.searchPromptCopy}>
                          No member found matching &quot;@{trimmedQuery}&quot;.
                        </Text>
                      </View>
                    }
                  />
                )}
              </KeyboardAvoidingView>
            </Animated.View>
          </View>
        </Modal>
      ) : null}

      {/* Friend Recommendations Chat Modal */}
      {chatTransition.rendered && chatFriend ? (
        <Modal
          visible={chatTransition.rendered}
          transparent
          animationType="none"
          statusBarTranslucent
          onRequestClose={handleCloseChat}
        >
          <View style={styles.modalHost}>
            <Animated.View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFill,
                styles.modalCanvasLayer,
                { opacity: chatTransition.opacity },
              ]}
            />
            <Animated.View
              style={[
                styles.modalHost,
                {
                  paddingTop: Math.max(insets.top, 14),
                  opacity: chatTransition.opacity,
                  transform: [{ translateY: chatTransition.translateY }],
                },
              ]}
            >
              <View style={styles.chatHeader}>
                <Pressable
                  onPress={handleCloseChat}
                  hitSlop={10}
                  style={styles.backPill}
                >
                  <BackArrowIcon size={16} color={Palette.glassInk} />
                </Pressable>

                <View style={styles.chatHeaderAvatar}>
                  {resolveImageUrl(chatFriend.avatar_url, 'w185') ? (
                    <Image
                      source={{ uri: resolveImageUrl(chatFriend.avatar_url, 'w185')! }}
                      style={styles.circleImg}
                      contentFit="cover"
                      cachePolicy="memory-disk"
                    />
                  ) : (
                    <Text selectable={false} style={styles.chatHeaderInitial}>
                      {(chatFriend.display_name || chatFriend.username || 'F')
                        .slice(0, 1)
                        .toUpperCase()}
                    </Text>
                  )}
                </View>

                <View style={styles.chatFriendIdentity}>
                  <Text selectable={false} numberOfLines={1} style={styles.chatFriendName}>
                    {chatFriend.display_name || chatFriend.username || 'Friend'}
                  </Text>
                  <Text selectable={false} numberOfLines={1} style={styles.chatFriendHandle}>
                    @{chatFriend.username || 'member'} · {chatMessages.length}{' '}
                    {chatMessages.length === 1 ? 'pick' : 'picks'}
                  </Text>
                </View>

                <Pressable
                  onPress={() => openProfileFromChat(chatFriend)}
                  hitSlop={8}
                  style={({ pressed }) => [styles.viewProfilePill, pressed && { opacity: 0.78 }]}
                >
                  <AppIcon name="person" size={13} color="#121318" />
                  <Text selectable={false} style={styles.viewProfileText}>
                    Profile
                  </Text>
                </Pressable>
              </View>

              <FlatList
                data={chatMessages}
                keyExtractor={(item) => item.id}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={[
                  styles.chatListContent,
                  { paddingBottom: Math.max(insets.bottom, 20) + 20 },
                  chatMessages.length === 0 && styles.chatListEmptyGrow,
                ]}
                ItemSeparatorComponent={() => <View style={{ height: 16 }} />}
                ListEmptyComponent={
                  <View style={styles.chatEmptyState}>
                    <View style={styles.chatEmptyIcon}>
                      <AppIcon name="send" size={24} color="#141106" />
                    </View>
                    <Text selectable={false} style={styles.chatEmptyTitle}>
                      No Picks Dropped Yet
                    </Text>
                    <Text selectable={false} style={styles.chatEmptyCopy}>
                      Tap Recommend on any movie or TV show to drop &quot;I recommended [movie name]&quot; right into {chatFriend.display_name || `@${chatFriend.username}`}&apos;s chat.
                    </Text>
                  </View>
                }
                renderItem={({ item, index }) => {
                  const isMine = item.sender_id === user?.id;
                  const bubbleTheme = isMine
                    ? MY_BUBBLE_PALETTE
                    : CHAT_BUBBLE_PALETTES[index % CHAT_BUBBLE_PALETTES.length];
                  const media = snapshotToRouteMedia(item);
                  const poster = resolveImageUrl(media.poster_path, 'w185');
                  const year = getMediaYear(media.release_date);
                  const time = formatShortTime(item.created_at);
                  const senderLabel = isMine
                    ? 'You'
                    : (chatFriend.display_name || chatFriend.username || 'Friend').split(' ')[0];

                  return (
                    <View
                      style={[
                        styles.chatBubbleRow,
                        isMine ? styles.chatRowRight : styles.chatRowLeft,
                      ]}
                    >
                      <View style={styles.chatBubbleOuter}>
                        <Pressable
                          onPress={() => openMediaFromChat(item)}
                          style={({ pressed }) => [
                            styles.chatBubble,
                            { backgroundColor: bubbleTheme.bg },
                            isMine ? styles.chatBubbleMineCorner : styles.chatBubbleTheirsCorner,
                            pressed && { opacity: 0.9, transform: [{ scale: 0.985 }] },
                          ]}
                        >
                          <View style={styles.chatBubbleTopMeta}>
                            <Text
                              selectable={false}
                              style={[styles.chatSenderName, { color: bubbleTheme.ink }]}
                            >
                              {senderLabel}
                            </Text>
                            {time ? (
                              <Text
                                selectable={false}
                                style={[styles.chatTimestampInline, { color: bubbleTheme.meta }]}
                              >
                                {time}
                              </Text>
                            ) : null}
                          </View>

                          <Text
                            selectable={false}
                            style={[styles.chatMessageText, { color: bubbleTheme.ink }]}
                          >
                            {item.message}
                          </Text>

                          <View style={styles.chatMediaCard}>
                            <View style={styles.chatMediaThumb}>
                              {poster ? (
                                <Image
                                  source={{ uri: poster }}
                                  style={styles.circleImg}
                                  contentFit="cover"
                                  cachePolicy="memory-disk"
                                />
                              ) : null}
                            </View>
                            <View style={{ flex: 1, gap: 2 }}>
                              <Text selectable={false} numberOfLines={2} style={styles.chatMediaTitle}>
                                {media.title}
                              </Text>
                              <Text selectable={false} style={styles.chatMediaMeta}>
                                {media.media_type === 'tv' ? 'Series' : 'Film'}
                                {year ? ` · ${year}` : ''}
                              </Text>
                              <Text selectable={false} style={styles.chatTapHint}>
                                Open details ↗
                              </Text>
                            </View>
                          </View>
                        </Pressable>

                        {/* Speech-bubble tail inspired by funky Chat cards */}
                        <View
                          pointerEvents="none"
                          style={[
                            styles.speechTail,
                            isMine
                              ? [styles.speechTailRight, { borderTopColor: bubbleTheme.bg }]
                              : [styles.speechTailLeft, { borderTopColor: bubbleTheme.bg }],
                          ]}
                        />
                      </View>
                    </View>
                  );
                }}
              />
            </Animated.View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.canvas,
  },
  ambientGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 180,
    experimental_backgroundImage:
      'linear-gradient(180deg, rgba(240, 214, 163, 0.07) 0%, rgba(11, 12, 16, 0) 100%)',
  },
  headerBlock: {
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  accentBar: {
    width: 3.5,
    height: 18,
    borderRadius: 2,
    backgroundColor: Palette.goldLight,
  },
  heading: {
    color: Palette.textPrimary,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  countText: {
    color: Palette.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  backPill: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Palette.glassBg,
    borderWidth: 1,
    borderColor: Palette.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gateWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  requestsBannerWrap: {
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 8,
  },
  requestsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 14,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  requestsBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    backgroundColor: Palette.coral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  requestsBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  requestsBannerText: {
    flex: 1,
    color: Palette.textPrimary,
    fontSize: 13.5,
    fontWeight: '700',
  },
  requestsList: {
    gap: 8,
  },
  requestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: 14,
    backgroundColor: Palette.cardElevated,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  requestAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#CBB8F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  requestAvatarLetter: {
    color: '#1A1724',
    fontSize: 15,
    fontWeight: '800',
  },
  reqActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  declineBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Palette.coralTint,
    borderWidth: 1,
    borderColor: 'rgba(224, 122, 122, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyPage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 18,
  },
  emptyTextBlock: {
    alignItems: 'center',
    gap: 6,
  },
  emptyHeadline: {
    color: Palette.textPrimary,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  emptyCopy: {
    color: Palette.textSecondary,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 280,
  },
  emptyCtaBtn: {
    minWidth: 184,
    marginTop: 2,
  },
  gridContent: {
    paddingHorizontal: 16,
    paddingTop: 20,
    gap: 22,
  },
  gridRow: {
    gap: 12,
    justifyContent: 'flex-start',
  },
  friendTile: {
    alignItems: 'center',
    gap: 6,
  },
  circleWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  circleImg: {
    width: '100%',
    height: '100%',
    borderRadius: 999,
  },
  circleInitial: {
    fontSize: 24,
    fontWeight: '800',
  },
  recCountBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 5,
    backgroundColor: '#121318',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  recCountBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
  },
  friendName: {
    color: Palette.textPrimary,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  friendSub: {
    color: Palette.textMuted,
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: -3,
  },
  addFabBubble: {
    position: 'absolute',
    right: 18,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    experimental_backgroundImage:
      'linear-gradient(145deg, rgba(255, 255, 255, 0.22) 0%, rgba(22, 28, 36, 0.85) 100%)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.36,
    shadowRadius: 12,
  },
  modalHost: {
    flex: 1,
  },
  modalCanvasLayer: {
    backgroundColor: Palette.canvas,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
  },
  modalTitle: {
    color: Palette.textPrimary,
    fontSize: 20,
    fontWeight: '800',
  },
  modalSub: {
    color: Palette.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  modalCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchWrap: {
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 44,
    borderRadius: 14,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    paddingHorizontal: 14,
  },
  searchInput: {
    flex: 1,
    color: Palette.textPrimary,
    fontSize: 14.5,
    paddingVertical: 0,
  },
  searchPromptState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 36,
    paddingBottom: 64,
    gap: 10,
  },
  atIconRing: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  atGlyph: {
    color: Palette.goldLight,
    fontSize: 26,
    fontWeight: '700',
  },
  searchPromptTitle: {
    color: Palette.textPrimary,
    fontSize: 17,
    fontWeight: '800',
  },
  searchPromptCopy: {
    color: Palette.textSecondary,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  searchResultsList: {
    paddingHorizontal: 16,
    paddingTop: 2,
  },
  personRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  searchAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  searchAvatarLetter: {
    fontSize: 17,
    fontWeight: '800',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  personId: {
    color: Palette.textPrimary,
    fontSize: 14.5,
    fontWeight: '700',
  },
  personSub: {
    color: Palette.textSecondary,
    fontSize: 12,
  },
  chatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
  },
  chatHeaderAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFD426',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  chatHeaderInitial: {
    color: '#161306',
    fontSize: 15,
    fontWeight: '900',
  },
  chatFriendIdentity: {
    flex: 1,
    gap: 1,
  },
  chatFriendName: {
    color: Palette.textPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
  chatFriendHandle: {
    color: Palette.textSecondary,
    fontSize: 11.5,
  },
  viewProfilePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    height: 34,
    borderRadius: 999,
    backgroundColor: '#FFD426',
  },
  viewProfileText: {
    color: '#121318',
    fontSize: 12,
    fontWeight: '800',
  },
  chatListContent: {
    paddingHorizontal: 16,
    paddingTop: 18,
  },
  chatListEmptyGrow: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  chatEmptyState: {
    alignItems: 'center',
    paddingHorizontal: 28,
    gap: 10,
  },
  chatEmptyIcon: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#FFD426',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  chatEmptyTitle: {
    color: Palette.textPrimary,
    fontSize: 18,
    fontWeight: '800',
  },
  chatEmptyCopy: {
    color: Palette.textSecondary,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  chatBubbleRow: {
    flexDirection: 'row',
  },
  chatRowRight: {
    justifyContent: 'flex-end',
  },
  chatRowLeft: {
    justifyContent: 'flex-start',
  },
  chatBubbleOuter: {
    maxWidth: '84%',
    position: 'relative',
    paddingBottom: 8,
  },
  chatBubble: {
    borderRadius: 24,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 9,
  },
  chatBubbleMineCorner: {
    borderBottomRightRadius: 8,
  },
  chatBubbleTheirsCorner: {
    borderBottomLeftRadius: 8,
  },
  chatBubbleTopMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  chatSenderName: {
    fontSize: 12.5,
    fontWeight: '900',
    letterSpacing: -0.1,
  },
  chatTimestampInline: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  chatMessageText: {
    fontSize: 14.5,
    fontWeight: '800',
    lineHeight: 19,
  },
  chatMediaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 8,
    borderRadius: 14,
    backgroundColor: '#11131A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  chatMediaThumb: {
    width: 44,
    height: 64,
    borderRadius: 9,
    overflow: 'hidden',
    backgroundColor: Palette.card,
  },
  chatMediaTitle: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  chatMediaMeta: {
    color: Palette.textSecondary,
    fontSize: 11,
  },
  chatTapHint: {
    color: '#FFD426',
    fontSize: 10.5,
    fontWeight: '800',
    marginTop: 2,
  },
  speechTail: {
    position: 'absolute',
    bottom: 0,
    width: 0,
    height: 0,
    borderTopWidth: 10,
  },
  speechTailLeft: {
    left: 16,
    borderRightWidth: 12,
    borderRightColor: 'transparent',
  },
  speechTailRight: {
    right: 16,
    borderLeftWidth: 12,
    borderLeftColor: 'transparent',
  },
});
