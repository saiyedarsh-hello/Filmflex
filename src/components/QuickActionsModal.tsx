import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import React from 'react';
import { Alert, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { CloseIcon } from '@/components/Icons';
import { Palette } from '@/constants/theme';
import { useCinePulse } from '@/context/CinePulseContext';
import { getMediaRouteTarget, getMediaYear, resolveImageUrl } from '@/lib/media-utils';

export function QuickActionsModal() {
  const router = useRouter();
  const {
    quickActionsMedia,
    closeQuickActions,
    entriesById,
    toggleWatchlist,
    removeEntry,
    openLogSheet,
  } = useCinePulse();

  if (!quickActionsMedia) return null;

  const entry = entriesById[quickActionsMedia.id];
  const isWatchlisted = entry?.status === 'watchlist';
  const isInList = Boolean(entry);
  const posterUrl = resolveImageUrl(quickActionsMedia.poster_path, 'w185');
  const year = getMediaYear(quickActionsMedia.release_date);

  const handleUnlist = () => {
    Alert.alert(
      'Unlist Title?',
      `Remove "${quickActionsMedia.title}" from your list?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Unlist',
          style: 'destructive',
          onPress: () => {
            removeEntry(quickActionsMedia.id);
            closeQuickActions();
          },
        },
      ]
    );
  };

  const handleWatchlist = () => {
    toggleWatchlist(quickActionsMedia);
    closeQuickActions();
  };

  const handleRate = () => {
    const target = quickActionsMedia;
    closeQuickActions();
    openLogSheet(target);
  };

  const handleDetails = () => {
    const route = getMediaRouteTarget(quickActionsMedia);
    closeQuickActions();
    router.push(route);
  };

  return (
    <Modal
      visible={Boolean(quickActionsMedia)}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={closeQuickActions}
    >
      <Pressable style={styles.backdrop} onPress={closeQuickActions}>
        <Pressable onPress={(e) => e.stopPropagation()} style={styles.card}>
          {/* Spotlight Header */}
          <View style={styles.header}>
            <View style={styles.posterThumb}>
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
                    {quickActionsMedia.title.slice(0, 1).toUpperCase()}
                  </Text>
                </View>
              )}
            </View>
            <View style={styles.headerMeta}>
              <Text selectable={false} numberOfLines={2} style={styles.title}>
                {quickActionsMedia.title}
              </Text>
              <Text selectable={false} style={styles.subtitle}>
                {quickActionsMedia.media_type === 'tv' ? 'Series' : 'Film'}
                {year ? ` · ${year}` : ''}
                {entry?.rating ? ` · ★ ${(entry.rating / 2).toFixed(1)}` : ''}
              </Text>
            </View>
            <Pressable onPress={closeQuickActions} hitSlop={10} style={styles.closeBtn}>
              <CloseIcon size={16} color={Palette.textSecondary} />
            </Pressable>
          </View>

          {/* Action Menu Rows */}
          <View style={styles.actions}>
            <Pressable
              onPress={handleRate}
              style={({ pressed }) => [styles.actionRow, styles.rateRow, pressed && styles.pressed]}
            >
              <Text selectable={false} style={styles.rateIcon}>
                ★
              </Text>
              <Text selectable={false} style={styles.rateText}>
                {entry ? 'Rate / Edit Log' : 'Rate & Log'}
              </Text>
            </Pressable>

            <Pressable
              onPress={handleWatchlist}
              style={({ pressed }) => [styles.actionRow, pressed && styles.pressed]}
            >
              <Text selectable={false} style={styles.actionIcon}>
                {isWatchlisted ? '✓' : '+'}
              </Text>
              <Text selectable={false} style={styles.actionText}>
                {isWatchlisted ? 'Unwatchlist' : 'Watchlist'}
              </Text>
            </Pressable>

            {isInList ? (
              <Pressable
                onPress={handleUnlist}
                style={({ pressed }) => [
                  styles.actionRow,
                  styles.unlistRow,
                  pressed && styles.pressed,
                ]}
              >
                <Text selectable={false} style={styles.unlistIcon}>
                  ✕
                </Text>
                <Text selectable={false} style={styles.unlistText}>
                  Unlist
                </Text>
              </Pressable>
            ) : null}

            <Pressable
              onPress={handleDetails}
              style={({ pressed }) => [styles.actionRow, pressed && styles.pressed]}
            >
              <Text selectable={false} style={styles.actionIcon}>
                ↗
              </Text>
              <Text selectable={false} style={styles.actionText}>
                Details
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: Palette.scrim,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 24,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    padding: 16,
    gap: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  posterThumb: {
    width: 48,
    height: 70,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: Palette.cardElevated,
    borderWidth: 1,
    borderColor: Palette.border,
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
    fontSize: 18,
    fontWeight: '700',
  },
  headerMeta: {
    flex: 1,
    gap: 4,
  },
  title: {
    color: Palette.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  subtitle: {
    color: Palette.textSecondary,
    fontSize: 12,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: Palette.cardElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: {
    gap: 8,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  rateRow: {
    backgroundColor: Palette.goldTint,
    borderColor: Palette.goldBorder,
  },
  rateIcon: {
    color: Palette.goldLight,
    fontSize: 15,
    fontWeight: '700',
    width: 18,
    textAlign: 'center',
  },
  rateText: {
    color: Palette.goldLight,
    fontSize: 14,
    fontWeight: '700',
  },
  actionIcon: {
    color: Palette.textPrimary,
    fontSize: 15,
    fontWeight: '700',
    width: 18,
    textAlign: 'center',
  },
  actionText: {
    color: Palette.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  unlistRow: {
    backgroundColor: Palette.coralTint,
    borderColor: 'rgba(224, 122, 122, 0.35)',
  },
  unlistIcon: {
    color: Palette.coral,
    fontSize: 14,
    fontWeight: '700',
    width: 18,
    textAlign: 'center',
  },
  unlistText: {
    color: Palette.coral,
    fontSize: 14,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.78,
  },
});
