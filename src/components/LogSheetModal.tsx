import { Image } from 'expo-image';
import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppAlert } from '@/components/AppAlertModal';
import { GoldButton } from '@/components/GoldButton';
import { AppIcon, CloseIcon } from '@/components/Icons';
import { RatingStars } from '@/components/RatingStars';
import { Palette } from '@/constants/theme';
import { useCinePulse } from '@/context/CinePulseContext';
import { triggerHaptic } from '@/lib/haptics';
import { getMediaYear, resolveImageUrl } from '@/lib/media-utils';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface GlassToggleChipProps {
  active: boolean;
  label: string;
  icon: 'favorite' | 'favorite_border' | 'repeat';
  activeColor: string;
  activeTone: 'gold' | 'sage';
  onPress: () => void;
}

function GlassToggleChip({
  active,
  label,
  icon,
  activeColor,
  activeTone,
  onPress,
}: GlassToggleChipProps) {
  const chipScale = useSharedValue(1);
  const iconScale = useSharedValue(1);
  const iconRotate = useSharedValue(0);
  const haloScale = useSharedValue(0.6);
  const haloOpacity = useSharedValue(0);
  const prevActiveRef = useRef(active);

  useEffect(() => {
    const justTurnedOn = active && !prevActiveRef.current;
    const justTurnedOff = !active && prevActiveRef.current;
    prevActiveRef.current = active;

    if (justTurnedOn) {
      if (activeTone === 'gold') {
        // Double heartbeat pop + soft champagne halo burst
        iconScale.value = withSequence(
          withSpring(1.42, { damping: 9, stiffness: 380, mass: 0.6 }),
          withSpring(0.92, { damping: 12, stiffness: 340 }),
          withSpring(1.2, { damping: 10, stiffness: 320 }),
          withSpring(1, { damping: 14, stiffness: 240 })
        );
        iconRotate.value = withSequence(
          withTiming(-12, { duration: 75 }),
          withTiming(10, { duration: 85 }),
          withSpring(0, { damping: 12, stiffness: 260 })
        );
        haloScale.value = 0.6;
        haloOpacity.value = 0.75;
        haloScale.value = withTiming(1.85, {
          duration: 380,
          easing: Easing.out(Easing.cubic),
        });
        haloOpacity.value = withTiming(0, {
          duration: 380,
          easing: Easing.out(Easing.cubic),
        });
      } else {
        // Rewatch spin + crisp pop
        iconScale.value = withSequence(
          withSpring(1.26, { damping: 10, stiffness: 340 }),
          withSpring(1, { damping: 14, stiffness: 240 })
        );
        iconRotate.value = withTiming(iconRotate.value + 360, {
          duration: 380,
          easing: Easing.out(Easing.cubic),
        });
        haloScale.value = 0.6;
        haloOpacity.value = 0.65;
        haloScale.value = withTiming(1.75, {
          duration: 360,
          easing: Easing.out(Easing.cubic),
        });
        haloOpacity.value = withTiming(0, {
          duration: 360,
          easing: Easing.out(Easing.cubic),
        });
      }
    } else if (justTurnedOff) {
      iconScale.value = withSequence(
        withTiming(0.84, { duration: 70 }),
        withSpring(1, { damping: 14, stiffness: 260 })
      );
    }
  }, [active, activeTone, haloOpacity, haloScale, iconRotate, iconScale]);

  const chipAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: chipScale.value }],
  }));

  const iconAnimStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: iconScale.value },
      { rotate: `${iconRotate.value}deg` },
    ],
  }));

  const haloAnimStyle = useAnimatedStyle(() => ({
    opacity: haloOpacity.value,
    transform: [{ scale: haloScale.value }],
  }));

  return (
    <AnimatedPressable
      onPress={() => {
        triggerHaptic('tick');
        onPress();
      }}
      onPressIn={() => {
        chipScale.value = withSpring(0.94, { damping: 16, stiffness: 320 });
      }}
      onPressOut={() => {
        chipScale.value = withSpring(1, { damping: 14, stiffness: 250 });
      }}
      style={[
        styles.toggleChip,
        active &&
          (activeTone === 'gold'
            ? styles.toggleChipFavorite
            : styles.toggleChipRewatch),
        chipAnimStyle,
      ]}
    >
      <View style={styles.toggleIconStage}>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.toggleHalo,
            {
              borderColor:
                activeTone === 'gold' ? Palette.goldLight : Palette.sage,
            },
            haloAnimStyle,
          ]}
        />
        <Animated.View style={iconAnimStyle}>
          <AppIcon
            name={icon}
            size={18}
            color={active ? activeColor : Palette.textSecondary}
          />
        </Animated.View>
      </View>
      <Text
        selectable={false}
        style={[
          styles.toggleLabel,
          active &&
            (activeTone === 'gold'
              ? { color: '#FFF3D6', fontWeight: '800' }
              : { color: '#E4FAEE', fontWeight: '800' }),
        ]}
      >
        {label}
      </Text>
    </AnimatedPressable>
  );
}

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

  const backdropOpacity = useSharedValue(0);
  const sheetOffset = useSharedValue(38);

  useEffect(() => {
    if (!logSheetMedia) {
      backdropOpacity.value = 0;
      sheetOffset.value = 38;
      return;
    }
    setRating(existingEntry?.rating ?? null);
    setIsFavorite(existingEntry?.isFavorite ?? false);
    setIsRewatch(false);
    backdropOpacity.value = withTiming(1, {
      duration: 190,
      easing: Easing.out(Easing.cubic),
    });
    sheetOffset.value = withSpring(0, {
      damping: 22,
      stiffness: 270,
      mass: 0.78,
    });
  }, [
    backdropOpacity,
    existingEntry?.isFavorite,
    existingEntry?.rating,
    logSheetMedia,
    sheetOffset,
  ]);

  const backdropAnimStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  const sheetAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: sheetOffset.value }],
  }));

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
    AppAlert.alert(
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
      animationType="none"
      statusBarTranslucent
      onRequestClose={closeLogSheet}
    >
      <Animated.View style={[styles.backdrop, backdropAnimStyle]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={closeLogSheet} />
        <Animated.View style={sheetAnimStyle}>
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}
          >
            <View style={styles.dragHandle} />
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

            {/* Letterboxd-style Half-Star Rating (tap or drag) */}
            <View style={styles.section}>
              <View style={styles.ratingHeader}>
                <Text selectable={false} style={styles.sectionLabel}>
                  Your Rating
                </Text>
                <View style={[styles.ratingPill, rating !== null && styles.ratingPillActive]}>
                  <AppIcon
                    name="star"
                    size={12}
                    color={rating !== null ? Palette.goldLight : Palette.textMuted}
                  />
                  <Text
                    selectable={false}
                    style={[
                      styles.ratingPillText,
                      rating !== null && styles.ratingPillTextActive,
                    ]}
                  >
                    {rating !== null ? `${(rating / 2).toFixed(1)} / 5` : 'Tap or drag'}
                  </Text>
                </View>
              </View>
              <RatingStars
                value={rating}
                onChange={setRating}
                starSize={36}
                showLabel={false}
              />
            </View>

            {/* Favorite & Rewatch glass toggles */}
            <View style={styles.togglesRow}>
              <GlassToggleChip
                active={isFavorite}
                label={isFavorite ? 'Favorited' : 'Favorite'}
                icon={isFavorite ? 'favorite' : 'favorite_border'}
                activeColor={Palette.goldLight}
                activeTone="gold"
                onPress={() => setIsFavorite((prev) => !prev)}
              />
              <GlassToggleChip
                active={isRewatch}
                label="Rewatch"
                icon="repeat"
                activeColor={Palette.sage}
                activeTone="sage"
                onPress={() => setIsRewatch((prev) => !prev)}
              />
            </View>

            {/* Actions */}
            <View style={styles.actionsRow}>
              {existingEntry ? (
                <GoldButton
                  label="Remove"
                  icon="delete"
                  variant="danger"
                  onPress={handleConfirmRemove}
                  style={styles.removeBtn}
                />
              ) : null}

              <GoldButton
                variant="accent"
                label={existingEntry ? 'Update Log' : 'Save Log'}
                icon="check"
                onPress={handleSave}
                style={styles.saveBtn}
              />
            </View>
          </Pressable>
        </Animated.View>
      </Animated.View>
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
    backgroundColor: '#0C0F16',
    experimental_backgroundImage:
      'linear-gradient(180deg, #131722 0%, #0A0C12 100%)',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 18,
  },
  dragHandle: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(244, 246, 250, 0.2)',
    marginBottom: 2,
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
  ratingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionLabel: {
    color: Palette.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: Palette.border,
  },
  ratingPillActive: {
    backgroundColor: 'rgba(240, 214, 163, 0.12)',
    borderColor: 'rgba(240, 214, 163, 0.36)',
  },
  ratingPillText: {
    color: Palette.textMuted,
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  ratingPillTextActive: {
    color: Palette.goldLight,
  },
  togglesRow: {
    flexDirection: 'row',
    gap: 10,
  },
  toggleChip: {
    flex: 1,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: 999,
    backgroundColor: '#10131D',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  toggleChipFavorite: {
    backgroundColor: '#241B0D',
    borderColor: 'rgba(240, 214, 163, 0.62)',
  },
  toggleChipRewatch: {
    backgroundColor: '#0E221B',
    borderColor: 'rgba(126, 191, 157, 0.62)',
  },
  toggleLabel: {
    color: '#D5DCE8',
    fontSize: 13.5,
    fontWeight: '700',
  },
  toggleIconStage: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleHalo: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 2,
  },
  removeBtn: {
    flex: 1,
    minHeight: 46,
  },
  saveBtn: {
    flex: 1,
    minHeight: 46,
  },
});
