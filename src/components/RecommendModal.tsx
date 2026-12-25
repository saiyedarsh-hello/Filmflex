import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppAlert } from '@/components/AppAlertModal';
import { GoldButton } from '@/components/GoldButton';
import { AppIcon, CloseIcon } from '@/components/Icons';
import { Palette } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useCinePulse } from '@/context/CinePulseContext';
import { fetchFriendsAndRecommendations, sendMovieRecommendation } from '@/lib/friends-api';
import { triggerHaptic } from '@/lib/haptics';
import { getMediaYear, resolveImageUrl } from '@/lib/media-utils';
import { playActionPring } from '@/lib/sound';
import type { UserProfile } from '@/types/social';

const FUNKY_BUBBLES = [
  { bg: '#FF6B6B', ink: '#140E10' }, // Punch coral
  { bg: '#FFD426', ink: '#181408' }, // Sunny yellow
  { bg: '#A8E6DC', ink: '#0E1C1B' }, // Electric mint
  { bg: '#CBB8F5', ink: '#171224' }, // Playful lavender
  { bg: '#4E8BFF', ink: '#F8FAFC' }, // Cobalt blue
  { bg: '#FF9B3D', ink: '#1A1108' }, // Tangerine
];

export function RecommendModal() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { width: screenWidth } = useWindowDimensions();
  const { user } = useAuth();
  const { recommendSheetMedia, closeRecommendSheet } = useCinePulse();

  const [friends, setFriends] = useState<UserProfile[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [sentIds, setSentIds] = useState<Record<string, boolean>>({});
  const [isSending, setIsSending] = useState(false);

  const bubbleTileWidth = Math.floor((Math.min(screenWidth, 440) - 40 - 24) / 3);
  const circleSize = Math.min(72, Math.max(58, bubbleTileWidth - 18));

  useEffect(() => {
    if (!recommendSheetMedia || !user?.id) return;
    let active = true;
    setSelectedIds({});
    setSentIds({});
    setIsLoading(true);

    fetchFriendsAndRecommendations(user.id)
      .then(({ friends: list }) => {
        if (!active) return;
        setFriends(list);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [recommendSheetMedia, user?.id]);

  if (!recommendSheetMedia) return null;

  const posterUrl = resolveImageUrl(recommendSheetMedia.poster_path, 'w185');
  const year = getMediaYear(recommendSheetMedia.release_date);

  const selectedFriends = friends.filter((f) => selectedIds[f.id] && !sentIds[f.id]);
  const selectedCount = selectedFriends.length;

  const toggleSelect = (friendId: string) => {
    if (sentIds[friendId] || isSending) return;
    triggerHaptic('tick');
    setSelectedIds((prev) => ({
      ...prev,
      [friendId]: !prev[friendId],
    }));
  };

  const handleSendSelected = async () => {
    if (!user?.id || selectedFriends.length === 0 || isSending) return;
    setIsSending(true);
    try {
      const results = await Promise.all(
        selectedFriends.map((friend) =>
          sendMovieRecommendation({
            senderId: user.id,
            recipientId: friend.id,
            media: recommendSheetMedia,
          })
        )
      );

      const nextSent: Record<string, boolean> = { ...sentIds };
      let anyFailed: string | undefined;
      results.forEach((res, idx) => {
        if (res.ok) {
          nextSent[selectedFriends[idx].id] = true;
        } else if (!anyFailed) {
          anyFailed = res.error;
        }
      });

      setSentIds(nextSent);
      setSelectedIds({});

      if (anyFailed) {
        AppAlert.alert(
          'Could not send',
          anyFailed || 'Make sure the recommendations table is created in Supabase.'
        );
        return;
      }

      triggerHaptic('confirm');
      playActionPring();
      setTimeout(() => {
        closeRecommendSheet();
      }, 360);
    } finally {
      setIsSending(false);
    }
  };

  const sendBtnLabel = isSending
    ? 'Sending...'
    : selectedCount === 0
    ? 'Pick Friends Above'
    : selectedCount === 1
    ? `Send to ${(selectedFriends[0].display_name || selectedFriends[0].username || 'Friend').split(' ')[0]}`
    : `Send to ${selectedCount} Friends`;

  return (
    <Modal
      visible={Boolean(recommendSheetMedia)}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={closeRecommendSheet}
    >
      <Pressable style={styles.backdrop} onPress={closeRecommendSheet}>
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 10 }]}
        >
          <View style={styles.dragHandle} />

          {/* Header with Mini Poster & Vibrant Tag */}
          <View style={styles.header}>
            <View style={styles.mediaRow}>
              <View style={styles.thumb}>
                {posterUrl ? (
                  <Image
                    source={{ uri: posterUrl }}
                    style={styles.thumbImg}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                  />
                ) : (
                  <View style={styles.thumbFallback}>
                    <Text selectable={false} style={styles.thumbFallbackText}>
                      {recommendSheetMedia.title.slice(0, 1).toUpperCase()}
                    </Text>
                  </View>
                )}
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <View style={styles.eyebrowPill}>
                  <Text selectable={false} style={styles.eyebrowText}>
                    SEND PICK
                  </Text>
                </View>
                <Text selectable={false} numberOfLines={2} style={styles.title}>
                  {recommendSheetMedia.title}
                </Text>
                <Text selectable={false} style={styles.sub}>
                  {recommendSheetMedia.media_type === 'tv' ? 'Series' : 'Film'}
                  {year ? ` · ${year}` : ''}
                </Text>
              </View>
            </View>

            <Pressable onPress={closeRecommendSheet} hitSlop={10} style={styles.closeBtn}>
              <CloseIcon size={18} color={Palette.textSecondary} />
            </Pressable>
          </View>

          {/* Insta-Style Circular Friend Bubbles */}
          {isLoading ? (
            <View style={styles.loadingWrap}>
              <ActivityIndicator color="#FFD426" />
            </View>
          ) : friends.length === 0 ? (
            <View style={styles.emptyWrap}>
              <Text selectable={false} style={styles.emptyTitle}>
                No Friends Yet
              </Text>
              <Text selectable={false} style={styles.emptySub}>
                Add friends by their @username first so you can send movie picks.
              </Text>
              <GoldButton
                label="Go to Friends"
                icon="people"
                compact
                onPress={() => {
                  closeRecommendSheet();
                  router.push('/(tabs)/friends' as Href);
                }}
              />
            </View>
          ) : (
            <>
              <FlatList
                data={friends}
                keyExtractor={(item) => item.id}
                numColumns={3}
                style={styles.gridList}
                showsVerticalScrollIndicator={false}
                columnWrapperStyle={styles.gridRow}
                contentContainerStyle={styles.gridContent}
                renderItem={({ item, index }) => {
                  const tone = FUNKY_BUBBLES[index % FUNKY_BUBBLES.length];
                  const rawName = item.display_name || item.username || 'Friend';
                  const shortName = rawName.split(' ')[0];
                  const avatarUrl = resolveImageUrl(item.avatar_url, 'w185');
                  const initial = rawName.slice(0, 1).toUpperCase();
                  const isSent = Boolean(sentIds[item.id]);
                  const isSelected = Boolean(selectedIds[item.id]) && !isSent;

                  return (
                    <Pressable
                      onPress={() => toggleSelect(item.id)}
                      style={({ pressed }) => [
                        styles.bubbleTile,
                        { width: bubbleTileWidth },
                        pressed && { transform: [{ scale: 0.94 }] },
                      ]}
                    >
                      <View
                        style={[
                          styles.ringOuter,
                          {
                            width: circleSize + 8,
                            height: circleSize + 8,
                            borderRadius: (circleSize + 8) / 2,
                            borderColor: isSelected
                              ? '#C9F26B'
                              : isSent
                              ? 'rgba(126, 191, 157, 0.7)'
                              : 'transparent',
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.avatarBubble,
                            {
                              width: circleSize,
                              height: circleSize,
                              borderRadius: circleSize / 2,
                              backgroundColor: tone.bg,
                              opacity: isSent ? 0.55 : 1,
                            },
                          ]}
                        >
                          {avatarUrl ? (
                            <Image
                              source={{ uri: avatarUrl }}
                              style={styles.avatarImg}
                              contentFit="cover"
                              cachePolicy="memory-disk"
                            />
                          ) : (
                            <Text selectable={false} style={[styles.avatarInitial, { color: tone.ink }]}>
                              {initial}
                            </Text>
                          )}
                        </View>

                        {(isSelected || isSent) && (
                          <View
                            style={[
                              styles.checkBadge,
                              isSent ? styles.checkBadgeSent : styles.checkBadgeSelected,
                            ]}
                          >
                            <AppIcon name="check" size={12} color="#111318" />
                          </View>
                        )}
                      </View>

                      <Text
                        selectable={false}
                        numberOfLines={1}
                        style={[
                          styles.bubbleName,
                          isSelected && styles.bubbleNameSelected,
                        ]}
                      >
                        {isSent ? 'Sent!' : shortName}
                      </Text>
                    </Pressable>
                  );
                }}
              />

              {/* Playful Speech Note + Vibrant Send Action */}
              <View style={styles.footerBar}>
                <View style={styles.speechPreview}>
                  <Text selectable={false} numberOfLines={1} style={styles.speechPreviewText}>
                    &quot;I recommended {recommendSheetMedia.title}&quot;
                  </Text>
                </View>

                <Pressable
                  disabled={selectedCount === 0 || isSending}
                  onPress={() => {
                    void handleSendSelected();
                  }}
                  style={({ pressed }) => [
                    styles.vibrantSendBtn,
                    selectedCount > 0
                      ? styles.vibrantSendBtnActive
                      : styles.vibrantSendBtnDisabled,
                    pressed && selectedCount > 0 && { opacity: 0.88, transform: [{ scale: 0.98 }] },
                  ]}
                >
                  <AppIcon
                    name="send"
                    size={16}
                    color={selectedCount > 0 ? '#111318' : Palette.textMuted}
                  />
                  <Text
                    selectable={false}
                    style={[
                      styles.vibrantSendText,
                      selectedCount === 0 && styles.vibrantSendTextDisabled,
                    ]}
                  >
                    {sendBtnLabel}
                  </Text>
                </Pressable>
              </View>
            </>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: Palette.scrim,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#131620',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderTopWidth: 1.5,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    paddingHorizontal: 20,
    paddingTop: 10,
    maxHeight: '80%',
    gap: 14,
  },
  dragHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  mediaRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  thumb: {
    width: 46,
    height: 68,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: Palette.cardElevated,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  thumbFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbFallbackText: {
    color: Palette.textMuted,
    fontSize: 16,
    fontWeight: '700',
  },
  eyebrowPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 999,
    backgroundColor: '#FFD426',
  },
  eyebrowText: {
    color: '#141106',
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    lineHeight: 20,
  },
  sub: {
    color: Palette.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Palette.cardElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingWrap: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  emptyWrap: {
    paddingVertical: 26,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    color: Palette.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  emptySub: {
    color: Palette.textSecondary,
    fontSize: 12.5,
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 260,
    marginBottom: 4,
  },
  gridList: {
    maxHeight: 290,
  },
  gridContent: {
    paddingTop: 4,
    paddingBottom: 6,
    gap: 16,
  },
  gridRow: {
    gap: 12,
    justifyContent: 'flex-start',
  },
  bubbleTile: {
    alignItems: 'center',
    gap: 6,
  },
  ringOuter: {
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  avatarBubble: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  avatarInitial: {
    fontSize: 24,
    fontWeight: '900',
  },
  checkBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#131620',
  },
  checkBadgeSelected: {
    backgroundColor: '#C9F26B',
  },
  checkBadgeSent: {
    backgroundColor: Palette.sage,
  },
  bubbleName: {
    color: '#E6EAF2',
    fontSize: 12.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  bubbleNameSelected: {
    color: '#C9F26B',
  },
  footerBar: {
    gap: 10,
    paddingTop: 4,
  },
  speechPreview: {
    alignSelf: 'center',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 212, 38, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 212, 38, 0.34)',
  },
  speechPreviewText: {
    color: '#FFD426',
    fontSize: 12,
    fontWeight: '700',
  },
  vibrantSendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    borderRadius: 999,
    paddingHorizontal: 20,
  },
  vibrantSendBtnActive: {
    backgroundColor: '#C9F26B',
    experimental_backgroundImage:
      'linear-gradient(135deg, #C9F26B 0%, #FFD426 55%, #FF9B3D 100%)',
    elevation: 6,
  },
  vibrantSendBtnDisabled: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: Palette.border,
  },
  vibrantSendText: {
    color: '#111318',
    fontSize: 14.5,
    fontWeight: '900',
    letterSpacing: -0.1,
  },
  vibrantSendTextDisabled: {
    color: Palette.textMuted,
    fontWeight: '700',
  },
});
