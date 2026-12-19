import { Image } from 'expo-image';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GoldButton } from '@/components/GoldButton';
import { CloseIcon } from '@/components/Icons';
import { RatingStars } from '@/components/RatingStars';
import { Palette } from '@/constants/theme';
import { useCinePulse } from '@/context/CinePulseContext';
import { getMediaYear, resolveImageUrl } from '@/lib/media-utils';

export function LogSheetModal() {
  const insets = useSafeAreaInsets();
  const {
    logSheetMedia,
    closeLogSheet,
    entriesById,
    logMedia,
    removeEntry,
  } = useCinePulse();

  const existingEntry = logSheetMedia ? entriesById[logSheetMedia.id] : undefined;

  const [rating, setRating] = useState<number | null>(null);
  const [isFavorite, setIsFavorite] = useState(false);
  const [isRewatch, setIsRewatch] = useState(false);

  useEffect(() => {
    if (!logSheetMedia) return;
    setRating(existingEntry?.rating ?? null);
    setIsFavorite(existingEntry?.isFavorite ?? false);
    setIsRewatch(false);
  }, [logSheetMedia, existingEntry?.rating, existingEntry?.isFavorite]);

  if (!logSheetMedia) return null;

  const posterUrl = resolveImageUrl(logSheetMedia.poster_path, 'w185');
  const year = getMediaYear(logSheetMedia.release_date);

  const handleSave = () => {
    logMedia({
      media: logSheetMedia,
      rating,
      rewatch: isRewatch,
      isFavorite,
    });
    closeLogSheet();
  };

  const handleConfirmRemove = () => {
    Alert.alert(
      'Remove from My List?',
      `Remove "${logSheetMedia.title}" and your log details from your list?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            removeEntry(logSheetMedia.id);
            closeLogSheet();
          },
        },
      ]
    );
  };

  return (
    <Modal
      visible={Boolean(logSheetMedia)}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={closeLogSheet}
    >
      <Pressable style={styles.backdrop} onPress={closeLogSheet}>
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}
        >
          {/* Header */}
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
                      {logSheetMedia.title.slice(0, 1).toUpperCase()}
                    </Text>
                  </View>
                )}
              </View>
              <View style={styles.titleBlock}>
                <Text selectable={false} numberOfLines={2} style={styles.title}>
                  {logSheetMedia.title}
                </Text>
                <View style={styles.metaRow}>
                  {year ? (
                    <Text selectable={false} style={styles.yearText}>
                      {year}
                    </Text>
                  ) : null}
                  <View style={styles.typePill}>
                    <Text selectable={false} style={styles.typePillText}>
                      {logSheetMedia.media_type === 'tv' ? 'Series' : 'Film'}
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            <Pressable onPress={closeLogSheet} hitSlop={10} style={styles.closeBtn}>
              <CloseIcon size={18} color={Palette.textSecondary} />
            </Pressable>
          </View>

          {/* Letterboxd-style Half-Star Rating */}
          <View style={styles.section}>
            <Text selectable={false} style={styles.sectionLabel}>
              Your Rating
            </Text>
            <RatingStars value={rating} onChange={setRating} starSize={34} />
          </View>

          {/* Favorite & Rewatch toggles */}
          <View style={styles.togglesRow}>
            <Pressable
              onPress={() => setIsFavorite((prev) => !prev)}
              style={({ pressed }) => [
                styles.toggleChip,
                isFavorite && styles.toggleChipFavorite,
                pressed && { opacity: 0.8 },
              ]}
            >
              <Text
                selectable={false}
                style={[styles.toggleIcon, isFavorite && { color: Palette.coral }]}
              >
                ♥
              </Text>
              <Text
                selectable={false}
                style={[styles.toggleLabel, isFavorite && { color: Palette.textPrimary }]}
              >
                Favorite
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setIsRewatch((prev) => !prev)}
              style={({ pressed }) => [
                styles.toggleChip,
                isRewatch && styles.toggleChipRewatch,
                pressed && { opacity: 0.8 },
              ]}
            >
              <Text
                selectable={false}
                style={[styles.toggleIcon, isRewatch && { color: Palette.sage }]}
              >
                ↻
              </Text>
              <Text
                selectable={false}
                style={[styles.toggleLabel, isRewatch && { color: Palette.textPrimary }]}
              >
                Rewatch
              </Text>
            </Pressable>
          </View>

          {/* Actions */}
          <View style={styles.actionsRow}>
            {existingEntry ? (
              <Pressable
                onPress={handleConfirmRemove}
                style={({ pressed }) => [styles.removeBtn, pressed && { opacity: 0.8 }]}
              >
                <Text selectable={false} style={styles.removeBtnText}>
                  Remove
                </Text>
              </Pressable>
            ) : null}

            <GoldButton
              label={existingEntry ? 'Update Log' : 'Save Log'}
              onPress={handleSave}
              style={{ flex: 1 }}
            />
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
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Palette.card,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: Palette.borderStrong,
    paddingHorizontal: 20,
    paddingTop: 18,
    gap: 18,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
  },
  mediaRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  thumb: {
    width: 48,
    height: 72,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: Palette.cardElevated,
    borderWidth: 1,
    borderColor: Palette.border,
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
    fontSize: 18,
    fontWeight: '700',
  },
  titleBlock: {
    flex: 1,
    gap: 6,
  },
  title: {
    color: Palette.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 21,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  yearText: {
    color: Palette.textSecondary,
    fontSize: 12,
  },
  typePill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(244, 246, 250, 0.06)',
    borderWidth: 1,
    borderColor: Palette.border,
  },
  typePillText: {
    color: Palette.textSecondary,
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Palette.cardElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: {
    gap: 10,
  },
  sectionLabel: {
    color: Palette.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  togglesRow: {
    flexDirection: 'row',
    gap: 10,
  },
  toggleChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  toggleChipFavorite: {
    backgroundColor: Palette.coralTint,
    borderColor: 'rgba(224, 122, 122, 0.45)',
  },
  toggleChipRewatch: {
    backgroundColor: Palette.sageTint,
    borderColor: 'rgba(126, 191, 157, 0.45)',
  },
  toggleIcon: {
    color: Palette.textSecondary,
    fontSize: 15,
    fontWeight: '700',
  },
  toggleLabel: {
    color: Palette.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
  removeBtn: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 999,
    backgroundColor: Palette.coralTint,
    borderWidth: 1,
    borderColor: 'rgba(224, 122, 122, 0.4)',
  },
  removeBtnText: {
    color: Palette.coral,
    fontSize: 13,
    fontWeight: '700',
  },
});
