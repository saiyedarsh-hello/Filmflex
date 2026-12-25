import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon, CloseIcon, PlusIcon, SearchIcon } from '@/components/Icons';
import { SpringPressable } from '@/components/SpringPressable';
import { Palette } from '@/constants/theme';
import { useCinePulse } from '@/context/CinePulseContext';
import { useModalTransition } from '@/hooks/useModalTransition';
import { fetchSearchMedia, fetchTrendingFeed } from '@/lib/api';
import { triggerHaptic } from '@/lib/haptics';
import { getMediaRouteTarget, getMediaYear, resolveImageUrl } from '@/lib/media-utils';
import type { Media, MediaFilterType } from '@/types/media';

const TYPE_TABS: { key: MediaFilterType; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'movie', label: 'Films' },
  { key: 'tv', label: 'Series' },
];

const ROW_HEIGHT = 88;
const ROW_GAP = 10;
const ROW_STRIDE = ROW_HEIGHT + ROW_GAP;

const ItemSeparator = () => <View style={styles.separator} />;

export function SearchModal() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { isSearchOpen, closeSearch, openLogSheet, entriesById } = useCinePulse();
  const { rendered, opacity, translateY, animateClose } = useModalTransition(
    isSearchOpen,
    24
  );

  const [query, setQuery] = useState('');
  const [filterType, setFilterType] = useState<MediaFilterType>('all');
  const [results, setResults] = useState<Media[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    if (!isSearchOpen) return;
    const focusTimer = setTimeout(() => {
      inputRef.current?.focus();
    }, 120);
    return () => clearTimeout(focusTimer);
  }, [isSearchOpen]);

  useEffect(() => {
    if (!isSearchOpen) return;

    const controller = new AbortController();
    const trimmed = query.trim();

    const timer = setTimeout(
      async () => {
        setIsLoading(true);
        setErrorMsg(null);
        try {
          const data = trimmed
            ? await fetchSearchMedia(trimmed, filterType, controller.signal)
            : await fetchTrendingFeed(filterType, 'trending', controller.signal);
          if (!controller.signal.aborted) {
            setResults(data);
          }
        } catch (err) {
          if ((err as Error).name !== 'AbortError' && !controller.signal.aborted) {
            setErrorMsg('Cannot reach CinePulse API. Ensure Next.js dev server is running.');
          }
        } finally {
          if (!controller.signal.aborted) {
            setIsLoading(false);
          }
        }
      },
      trimmed ? 250 : 0
    );

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [isSearchOpen, query, filterType]);

  const handleOpenDetails = useCallback(
    (media: Media) => {
      closeSearch();
      router.push(getMediaRouteTarget(media));
    },
    [closeSearch, router]
  );

  const handleQuickLog = useCallback(
    (media: Media) => {
      closeSearch();
      openLogSheet(media);
    },
    [closeSearch, openLogSheet]
  );

  const getItemLayout = useCallback(
    (_data: ArrayLike<Media> | null | undefined, index: number) => ({
      length: ROW_HEIGHT,
      offset: ROW_STRIDE * index,
      index,
    }),
    []
  );

  const renderItem = useCallback(
    ({ item }: { item: Media }) => {
      const thumb = resolveImageUrl(item.poster_path, 'w185');
      const year = getMediaYear(item.release_date);
      const existing = entriesById[item.id];
      const isLogged = existing && existing.status !== 'watchlist';

      return (
        <Pressable
          onPress={() => handleOpenDetails(item)}
          style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
        >
          <View style={styles.rowPoster}>
            {thumb ? (
              <Image
                source={{ uri: thumb }}
                recyclingKey={item.id}
                style={styles.rowPosterImg}
                contentFit="cover"
                cachePolicy="memory-disk"
                transition={0}
              />
            ) : (
              <View style={styles.rowPosterFallback}>
                <Text selectable={false} style={styles.rowFallbackLetter}>
                  {item.title.slice(0, 1).toUpperCase()}
                </Text>
              </View>
            )}
          </View>

          <View style={styles.rowMeta}>
            <Text selectable={false} numberOfLines={2} style={styles.rowTitle}>
              {item.title}
            </Text>
            <View style={styles.rowSub}>
              <Text selectable={false} style={styles.rowBadge}>
                {item.media_type === 'tv' ? 'Series' : 'Film'}
              </Text>
              {year ? (
                <Text selectable={false} style={styles.rowYear}>
                  {year}
                </Text>
              ) : null}
              {item.vote_average && item.vote_average > 0 ? (
                <View style={styles.rowScoreWrap}>
                  <AppIcon name="star" size={11} color={Palette.goldMid} />
                  <Text selectable={false} style={styles.rowScore}>
                    {item.vote_average.toFixed(1)}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>

          {isLogged ? (
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                handleQuickLog(item);
              }}
              style={({ pressed }) => [styles.loggedBtn, pressed && { opacity: 0.78 }]}
            >
              {existing.rating ? (
                <View style={styles.loggedBtnInner}>
                  <AppIcon name="star" size={11} color={Palette.sage} />
                  <Text selectable={false} style={styles.loggedBtnText}>
                    {(existing.rating / 2).toFixed(1)}
                  </Text>
                </View>
              ) : (
                <AppIcon name="check" size={14} color={Palette.sage} />
              )}
            </Pressable>
          ) : (
            <SpringPressable
              accessibilityRole="button"
              accessibilityLabel={`Log ${item.title}`}
              onPress={(e) => {
                e.stopPropagation();
                triggerHaptic('tap');
                handleQuickLog(item);
              }}
              hitSlop={6}
              style={styles.plusLogBtn}
            >
              <PlusIcon size={18} color={Palette.glassInk} />
            </SpringPressable>
          )}
        </Pressable>
      );
    },
    [entriesById, handleOpenDetails, handleQuickLog]
  );

  if (!rendered) return null;

  const handleClose = () => animateClose(closeSearch);

  return (
    <Modal
      visible={rendered}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <Animated.View style={[styles.backdrop, { opacity }]}>
        <Animated.View
          style={[
            styles.container,
            {
              paddingTop: Math.max(insets.top, 14),
              transform: [{ translateY }],
            },
          ]}
        >
          {/* Top Search Bar */}
          <View style={styles.topRow}>
            <View style={styles.inputBox}>
              <SearchIcon size={18} color={Palette.textSecondary} />
              <TextInput
                ref={inputRef}
                value={query}
                onChangeText={setQuery}
                placeholder="Search movies & TV shows..."
                placeholderTextColor={Palette.textMuted}
                returnKeyType="search"
                autoCorrect={false}
                style={styles.input}
              />
              {query.length > 0 ? (
                <SpringPressable onPress={() => setQuery('')} hitSlop={8}>
                  <CloseIcon size={16} color={Palette.textSecondary} />
                </SpringPressable>
              ) : null}
            </View>

            <SpringPressable onPress={handleClose} hitSlop={10} style={styles.cancelBtn}>
              <Text selectable={false} style={styles.cancelText}>
                Close
              </Text>
            </SpringPressable>
          </View>

        {/* All / Films / Series Tabs */}
        <View style={styles.tabsRow}>
          {TYPE_TABS.map((tab) => {
            const active = filterType === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => setFilterType(tab.key)}
                style={[styles.tabPill, active && styles.tabPillActive]}
              >
                <Text selectable={false} style={[styles.tabText, active && styles.tabTextActive]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
          {!query.trim() && (
            <Text selectable={false} style={styles.trendingHint}>
              Trending now
            </Text>
          )}
        </View>

        {/* Results */}
        {isLoading && results.length === 0 ? (
          <View style={styles.centered}>
            <ActivityIndicator color={Palette.goldLight} />
          </View>
        ) : errorMsg ? (
          <View style={styles.centered}>
            <Text selectable={false} style={styles.errorText}>
              {errorMsg}
            </Text>
          </View>
        ) : (
          <FlatList
            data={results}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            getItemLayout={getItemLayout}
            ItemSeparatorComponent={ItemSeparator}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            removeClippedSubviews={Platform.OS === 'android'}
            initialNumToRender={10}
            maxToRenderPerBatch={10}
            windowSize={5}
            contentContainerStyle={[
              styles.listContent,
              { paddingBottom: Math.max(insets.bottom, 16) + 16 },
            ]}
            ListEmptyComponent={
              <View style={styles.centered}>
                <Text selectable={false} style={styles.emptyText}>
                  No matches found.
                </Text>
              </View>
            }
          />
        )}
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: Palette.canvas,
  },
  container: {
    flex: 1,
    backgroundColor: Palette.canvas,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  inputBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 44,
    borderRadius: 14,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    paddingHorizontal: 12,
  },
  input: {
    flex: 1,
    color: Palette.textPrimary,
    fontSize: 14,
    paddingVertical: 0,
  },
  cancelBtn: {
    paddingHorizontal: 6,
    paddingVertical: 8,
  },
  cancelText: {
    color: Palette.goldLight,
    fontSize: 14,
    fontWeight: '600',
  },
  tabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
  },
  tabPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  tabPillActive: {
    backgroundColor: Palette.glassBg,
    experimental_backgroundImage: Palette.glassGradient,
    borderColor: Palette.glassBorder,
  },
  tabText: {
    color: Palette.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  tabTextActive: {
    color: Palette.glassInk,
  },
  trendingHint: {
    marginLeft: 'auto',
    color: Palette.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  separator: {
    height: ROW_GAP,
  },
  row: {
    height: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 16,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  rowPressed: {
    opacity: 0.82,
  },
  rowPoster: {
    width: 48,
    height: 70,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: Palette.cardElevated,
  },
  rowPosterImg: {
    width: '100%',
    height: '100%',
  },
  rowPosterFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowFallbackLetter: {
    color: Palette.textMuted,
    fontSize: 16,
    fontWeight: '700',
  },
  rowMeta: {
    flex: 1,
    gap: 5,
  },
  rowTitle: {
    color: Palette.textPrimary,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 19,
  },
  rowSub: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rowBadge: {
    color: Palette.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  rowYear: {
    color: Palette.textMuted,
    fontSize: 11,
  },
  rowScoreWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  rowScore: {
    color: Palette.goldMid,
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  plusLogBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Palette.glassBg,
    experimental_backgroundImage: Palette.glassGradient,
    borderWidth: 1,
    borderColor: Palette.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loggedBtn: {
    paddingHorizontal: 11,
    height: 36,
    borderRadius: 18,
    backgroundColor: Palette.sageTint,
    borderWidth: 1,
    borderColor: 'rgba(126, 191, 157, 0.48)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loggedBtnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  loggedBtnText: {
    color: Palette.sage,
    fontSize: 12,
    fontWeight: '700',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  emptyText: {
    color: Palette.textSecondary,
    fontSize: 14,
  },
  errorText: {
    color: Palette.coral,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
  },
});
