import { Image } from 'expo-image';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GoldButton } from '@/components/GoldButton';
import { AppIcon, CloseIcon, SearchIcon } from '@/components/Icons';
import { Palette } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useCinePulse } from '@/context/CinePulseContext';
import { fetchSearchMedia, fetchTrendingFeed } from '@/lib/api';
import { getMediaYear, resolveImageUrl } from '@/lib/media-utils';
import { MAX_SHOWCASE_MOVIES } from '@/lib/showcase';
import type { Media } from '@/types/media';

interface ShowcasePickerModalProps {
  visible: boolean;
  initialSelected: Media[];
  onClose: () => void;
}

export function ShowcasePickerModal({
  visible,
  initialSelected,
  onClose,
}: ShowcasePickerModalProps) {
  const insets = useSafeAreaInsets();
  const { saveShowcase } = useAuth();
  const { entries } = useCinePulse();

  const [selected, setSelected] = useState<Media[]>([]);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Media[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const loggedMovies = useMemo(
    () =>
      entries
        .filter((e) => e.media.media_type === 'movie')
        .map((e) => e.media),
    [entries]
  );

  useEffect(() => {
    if (!visible) return;
    setSelected(initialSelected.slice(0, MAX_SHOWCASE_MOVIES));
    setQuery('');
  }, [initialSelected, visible]);

  useEffect(() => {
    if (!visible) return;
    const controller = new AbortController();
    const trimmed = query.trim();

    const timer = setTimeout(
      async () => {
        setIsLoading(true);
        try {
          if (trimmed) {
            const searched = await fetchSearchMedia(trimmed, 'movie', controller.signal);
            if (!controller.signal.aborted) {
              setResults(searched.slice(0, 25));
            }
          } else {
            const trending = await fetchTrendingFeed('movie', 'trending', controller.signal);
            if (!controller.signal.aborted) {
              const seen = new Set<string>();
              const combined: Media[] = [];
              for (const m of [...loggedMovies, ...trending]) {
                if (!seen.has(m.id)) {
                  seen.add(m.id);
                  combined.push(m);
                }
              }
              setResults(combined.slice(0, 30));
            }
          }
        } catch {
          if (!controller.signal.aborted && !trimmed) {
            setResults(loggedMovies);
          }
        } finally {
          if (!controller.signal.aborted) {
            setIsLoading(false);
          }
        }
      },
      trimmed ? 240 : 0
    );

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [loggedMovies, query, visible]);

  if (!visible) return null;

  const selectedIds = new Set(selected.map((m) => m.id));

  const toggleMovie = (movie: Media) => {
    if (selectedIds.has(movie.id)) {
      setSelected((prev) => prev.filter((m) => m.id !== movie.id));
      return;
    }
    if (selected.length >= MAX_SHOWCASE_MOVIES) {
      return;
    }
    setSelected((prev) => [...prev, movie]);
  };

  const handleSave = async () => {
    setSaving(true);
    await saveShowcase(selected);
    setSaving(false);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="none"
      presentationStyle="fullScreen"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={[styles.screen, { paddingTop: Math.max(insets.top, 14) }]}>
        <View style={styles.topBar}>
          <View style={{ flex: 1 }}>
            <Text selectable={false} style={styles.title}>
              Your Showcase ({selected.length}/{MAX_SHOWCASE_MOVIES})
            </Text>
            <Text selectable={false} style={styles.subtitle}>
              Pick up to 5 favorite movies to feature at the top of your profile.
            </Text>
          </View>
          <Pressable onPress={onClose} hitSlop={10} style={styles.closeBtn}>
            <CloseIcon size={18} color={Palette.glassInk} />
          </Pressable>
        </View>

        {/* 5-Slot Selected Showcase Strip */}
        <View style={styles.selectedBlock}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.selectedStrip}
          >
            {[0, 1, 2, 3, 4].map((slotIdx) => {
              const movie = selected[slotIdx];
              const poster = movie ? resolveImageUrl(movie.poster_path, 'w185') : null;
              return (
                <Pressable
                  key={slotIdx}
                  onPress={() => {
                    if (movie) toggleMovie(movie);
                  }}
                  style={[styles.slotCard, movie && styles.slotCardFilled]}
                >
                  {movie && poster ? (
                    <>
                      <Image
                        source={{ uri: poster }}
                        style={styles.slotImg}
                        contentFit="cover"
                        cachePolicy="memory-disk"
                      />
                      <View style={styles.removeBadge}>
                        <CloseIcon size={11} color="#FFFFFF" />
                      </View>
                    </>
                  ) : (
                    <Text selectable={false} style={styles.slotNum}>
                      #{slotIdx + 1}
                    </Text>
                  )}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Search Input */}
        <View style={styles.searchWrap}>
          <View style={styles.searchBox}>
            <SearchIcon size={17} color={Palette.textSecondary} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search any movie to add..."
              placeholderTextColor={Palette.textMuted}
              autoCorrect={false}
              style={styles.searchInput}
            />
            {query.length > 0 ? (
              <Pressable onPress={() => setQuery('')} hitSlop={8}>
                <CloseIcon size={15} color={Palette.textSecondary} />
              </Pressable>
            ) : null}
          </View>
        </View>

        {isLoading && results.length === 0 ? (
          <View style={styles.centered}>
            <ActivityIndicator color={Palette.glassInk} />
          </View>
        ) : (
          <FlatList
            data={results}
            keyExtractor={(item) => item.id}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.listContent}
            ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
            renderItem={({ item }) => {
              const isPicked = selectedIds.has(item.id);
              const atLimit = !isPicked && selected.length >= MAX_SHOWCASE_MOVIES;
              const poster = resolveImageUrl(item.poster_path, 'w185');
              const year = getMediaYear(item.release_date);

              return (
                <Pressable
                  onPress={() => toggleMovie(item)}
                  style={[
                    styles.row,
                    isPicked && styles.rowSelected,
                    atLimit && { opacity: 0.5 },
                  ]}
                >
                  <View style={styles.rowPoster}>
                    {poster ? (
                      <Image
                        source={{ uri: poster }}
                        style={styles.rowPosterImg}
                        contentFit="cover"
                        cachePolicy="memory-disk"
                      />
                    ) : null}
                  </View>
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text selectable={false} numberOfLines={1} style={styles.rowTitle}>
                      {item.title}
                    </Text>
                    <Text selectable={false} style={styles.rowMeta}>
                      {year || 'Film'}
                      {item.genres?.[0] ? ` · ${item.genres[0]}` : ''}
                    </Text>
                  </View>
                  <View style={[styles.pickPill, isPicked && styles.pickPillActive]}>
                    <AppIcon
                      name={isPicked ? 'check' : 'add'}
                      size={13}
                      color={isPicked ? Palette.goldLight : Palette.glassInk}
                    />
                    <Text
                      selectable={false}
                      style={[styles.pickText, isPicked && styles.pickTextActive]}
                    >
                      {isPicked ? 'Picked' : 'Select'}
                    </Text>
                  </View>
                </Pressable>
              );
            }}
          />
        )}

        <View
          style={[
            styles.footerBar,
            { paddingBottom: Math.max(insets.bottom, 14) + 6 },
          ]}
        >
          <GoldButton
            label={saving ? 'Saving Showcase...' : `Save Showcase (${selected.length}/5)`}
            icon="check"
            onPress={handleSave}
            disabled={saving}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.canvas,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
  },
  title: {
    color: Palette.textPrimary,
    fontSize: 18,
    fontWeight: '800',
  },
  subtitle: {
    color: Palette.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Palette.glassBg,
    borderWidth: 1,
    borderColor: Palette.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedBlock: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
  },
  selectedStrip: {
    paddingHorizontal: 18,
    gap: 10,
  },
  slotCard: {
    width: 62,
    aspectRatio: 2 / 3,
    borderRadius: 12,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Palette.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  slotCardFilled: {
    borderStyle: 'solid',
    borderColor: Palette.goldBorder,
  },
  slotImg: {
    width: '100%',
    height: '100%',
  },
  slotNum: {
    color: Palette.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  removeBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: 'rgba(11, 12, 16, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchWrap: {
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 44,
    borderRadius: 14,
    paddingHorizontal: 13,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
  },
  searchInput: {
    flex: 1,
    color: Palette.textPrimary,
    fontSize: 14,
    paddingVertical: 0,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingHorizontal: 18,
    paddingBottom: 18,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 16,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  rowSelected: {
    borderColor: Palette.goldBorder,
    backgroundColor: Palette.cardElevated,
  },
  rowPoster: {
    width: 44,
    height: 64,
    borderRadius: 9,
    overflow: 'hidden',
    backgroundColor: Palette.cardElevated,
  },
  rowPosterImg: {
    width: '100%',
    height: '100%',
  },
  rowTitle: {
    color: Palette.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  rowMeta: {
    color: Palette.textSecondary,
    fontSize: 12,
  },
  pickPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: Palette.glassBg,
    borderWidth: 1,
    borderColor: Palette.glassBorder,
  },
  pickPillActive: {
    borderColor: Palette.goldBorder,
    backgroundColor: 'rgba(240, 214, 163, 0.14)',
  },
  pickText: {
    color: Palette.glassInk,
    fontSize: 11.5,
    fontWeight: '700',
  },
  pickTextActive: {
    color: Palette.goldLight,
  },
  footerBar: {
    paddingHorizontal: 18,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
    backgroundColor: Palette.canvas,
  },
});
