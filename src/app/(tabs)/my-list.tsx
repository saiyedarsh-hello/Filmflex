import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GoldButton } from '@/components/GoldButton';
import { CloseIcon, SearchIcon } from '@/components/Icons';
import { MediaCard } from '@/components/MediaCard';
import { FLOATING_BAR_CLEARANCE, Palette } from '@/constants/theme';
import { useCinePulse } from '@/context/CinePulseContext';
import { fetchSearchMedia, fetchTrendingFeed } from '@/lib/api';
import { getMediaRouteTarget, getMediaYear, resolveImageUrl } from '@/lib/media-utils';
import type { CustomList, Media, UserMediaEntry } from '@/types/media';

type MyListTab = 'all' | 'favorites' | 'watching' | 'watched' | 'watchlist';

const TABS: { key: MyListTab; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'favorites', label: 'Favorites' },
  { key: 'watching', label: 'Watching' },
  { key: 'watched', label: 'Watched' },
  { key: 'watchlist', label: 'Watchlist' },
];

export default function MyListScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const {
    entries,
    customLists,
    removeEntry,
    createCustomList,
    deleteCustomList,
    toggleMediaInCustomList,
  } = useCinePulse();

  const [activeTab, setActiveTab] = useState<MyListTab>('all');
  const [isNewListOpen, setIsNewListOpen] = useState(false);
  const [newListName, setNewListName] = useState('');

  const [pickerListId, setPickerListId] = useState<string | null>(null);
  const [pickerQuery, setPickerQuery] = useState('');
  const [pickerResults, setPickerResults] = useState<Media[]>([]);
  const [isSearchingPicker, setIsSearchingPicker] = useState(false);

  const filteredEntries = useMemo<UserMediaEntry[]>(() => {
    return entries.filter((entry) => {
      if (activeTab === 'favorites') return entry.isFavorite;
      if (activeTab === 'watching') return entry.status === 'watching';
      if (activeTab === 'watched') return entry.status === 'watched';
      if (activeTab === 'watchlist') return entry.status === 'watchlist';
      return true;
    });
  }, [entries, activeTab]);

  const activePickerList: CustomList | undefined = useMemo(
    () => customLists.find((l) => l.id === pickerListId),
    [customLists, pickerListId]
  );

  useEffect(() => {
    if (!pickerListId) return;
    const controller = new AbortController();
    const trimmed = pickerQuery.trim();

    const timer = setTimeout(
      async () => {
        setIsSearchingPicker(true);
        try {
          const data = trimmed
            ? await fetchSearchMedia(trimmed, 'all', controller.signal)
            : await fetchTrendingFeed('all', 'trending', controller.signal);
          if (!controller.signal.aborted) {
            setPickerResults(data.slice(0, 20));
          }
        } catch {
          // Ignore picker abort/network issues
        } finally {
          if (!controller.signal.aborted) {
            setIsSearchingPicker(false);
          }
        }
      },
      trimmed ? 240 : 0
    );

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [pickerListId, pickerQuery]);

  const handleConfirmUnlog = (entry: UserMediaEntry) => {
    Alert.alert(
      'Remove Logged Title?',
      `Remove "${entry.media.title}" from your list?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => removeEntry(entry.mediaId),
        },
      ]
    );
  };

  const handleCreateList = () => {
    const created = createCustomList(newListName);
    if (!created) return;
    setNewListName('');
    setIsNewListOpen(false);
  };

  const handleConfirmDeleteList = (list: CustomList) => {
    Alert.alert(
      'Delete Custom List?',
      `Delete "${list.name}"? This only removes the custom list.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => deleteCustomList(list.id),
        },
      ]
    );
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.headerBlock}>
        <View style={styles.headerTop}>
          <Text selectable={false} style={styles.heading}>
            My List
          </Text>
          <Text selectable={false} style={styles.countText}>
            {entries.length} {entries.length === 1 ? 'title' : 'titles'}
          </Text>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsRow}
        >
          {TABS.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => setActiveTab(tab.key)}
                style={[styles.tabPill, active && styles.tabPillActive]}
              >
                <Text selectable={false} style={[styles.tabText, active && styles.tabTextActive]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={filteredEntries}
        keyExtractor={(item) => item.mediaId}
        numColumns={2}
        showsVerticalScrollIndicator={false}
        removeClippedSubviews={Platform.OS === 'android'}
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={5}
        updateCellsBatchingPeriod={40}
        columnWrapperStyle={styles.columnWrapper}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: insets.bottom + FLOATING_BAR_CLEARANCE },
        ]}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text selectable={false} style={styles.emptyText}>
              No titles in this tab yet.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <MediaCard
            media={item.media}
            onStatusBadgePress={() => handleConfirmUnlog(item)}
          />
        )}
        ListFooterComponent={
          <View style={styles.customSection}>
            <View style={styles.customHeader}>
              <Text selectable={false} style={styles.customTitle}>
                Custom Lists
              </Text>
              <GoldButton
                label="+ New List"
                compact
                onPress={() => setIsNewListOpen(true)}
              />
            </View>

            {customLists.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text selectable={false} style={styles.emptyText}>
                  Create personal themed lists (e.g. Sci-Fi Favorites, Weekend Picks).
                </Text>
              </View>
            ) : (
              customLists.map((list) => (
                <View key={list.id} style={styles.customCard}>
                  <View style={styles.customCardTop}>
                    <View style={{ flex: 1 }}>
                      <Text selectable={false} style={styles.customCardTitle}>
                        {list.name}
                      </Text>
                      <Text selectable={false} style={styles.customCardCount}>
                        {list.items.length} {list.items.length === 1 ? 'title' : 'titles'}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => {
                        setPickerQuery('');
                        setPickerListId(list.id);
                      }}
                      style={styles.smallActionBtn}
                    >
                      <Text selectable={false} style={styles.smallActionText}>
                        + Add Titles
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => handleConfirmDeleteList(list)}
                      style={styles.deleteListBtn}
                    >
                      <Text selectable={false} style={styles.deleteListText}>
                        Delete
                      </Text>
                    </Pressable>
                  </View>

                  {list.items.length > 0 && (
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.customPosterStrip}
                    >
                      {list.items.map((media) => {
                        const poster = resolveImageUrl(media.poster_path, 'w185');
                        return (
                          <Pressable
                            key={media.id}
                            onPress={() => router.push(getMediaRouteTarget(media))}
                            style={styles.miniPosterCard}
                          >
                            {poster ? (
                              <Image
                                source={{ uri: poster }}
                                style={styles.miniPosterImg}
                                contentFit="cover"
                                cachePolicy="memory-disk"
                              />
                            ) : (
                              <View style={styles.miniPosterFallback}>
                                <Text selectable={false} style={styles.miniPosterLetter}>
                                  {media.title.slice(0, 1).toUpperCase()}
                                </Text>
                              </View>
                            )}
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                  )}
                </View>
              ))
            )}
          </View>
        }
      />

      {/* Create Custom List Modal */}
      <Modal
        visible={isNewListOpen}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setIsNewListOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setIsNewListOpen(false)}>
          <Pressable onPress={(e) => e.stopPropagation()} style={styles.dialogCard}>
            <Text selectable={false} style={styles.dialogTitle}>
              New Custom List
            </Text>
            <TextInput
              value={newListName}
              onChangeText={setNewListName}
              placeholder="e.g. Late Night Thrillers"
              placeholderTextColor={Palette.textMuted}
              autoFocus
              style={styles.dialogInput}
            />
            <View style={styles.dialogActions}>
              <Pressable onPress={() => setIsNewListOpen(false)} style={styles.cancelPill}>
                <Text selectable={false} style={styles.cancelPillText}>
                  Cancel
                </Text>
              </Pressable>
              <GoldButton label="Create" compact onPress={handleCreateList} />
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Add / Remove Titles Picker Modal */}
      <Modal
        visible={Boolean(pickerListId)}
        animationType="slide"
        presentationStyle="fullScreen"
        statusBarTranslucent
        onRequestClose={() => setPickerListId(null)}
      >
        <View
          style={[
            styles.pickerScreen,
            { paddingTop: Math.max(insets.top, 14), paddingBottom: insets.bottom },
          ]}
        >
          <View style={styles.pickerHeader}>
            <View style={{ flex: 1 }}>
              <Text selectable={false} style={styles.pickerTitle} numberOfLines={1}>
                {activePickerList?.name || 'Edit List'}
              </Text>
              <Text selectable={false} style={styles.pickerSub}>
                Tap titles to add or remove
              </Text>
            </View>
            <Pressable onPress={() => setPickerListId(null)} style={styles.closeIconBtn}>
              <CloseIcon size={18} color={Palette.textPrimary} />
            </Pressable>
          </View>

          <View style={styles.pickerSearchBox}>
            <SearchIcon size={17} color={Palette.textSecondary} />
            <TextInput
              value={pickerQuery}
              onChangeText={setPickerQuery}
              placeholder="Search titles to add..."
              placeholderTextColor={Palette.textMuted}
              autoCorrect={false}
              style={styles.pickerInput}
            />
          </View>

          {isSearchingPicker && pickerResults.length === 0 ? (
            <View style={styles.centered}>
              <ActivityIndicator color={Palette.goldLight} />
            </View>
          ) : (
            <FlatList
              data={pickerResults}
              keyExtractor={(item) => item.id}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.pickerListContent}
              ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
              renderItem={({ item }) => {
                const isAdded = Boolean(
                  activePickerList?.items.some((existing) => existing.id === item.id)
                );
                const thumb = resolveImageUrl(item.poster_path, 'w185');
                const year = getMediaYear(item.release_date);

                return (
                  <Pressable
                    onPress={() => {
                      if (activePickerList) {
                        toggleMediaInCustomList(activePickerList.id, item);
                      }
                    }}
                    style={[styles.pickerRow, isAdded && styles.pickerRowAdded]}
                  >
                    <View style={styles.pickerThumb}>
                      {thumb ? (
                        <Image
                          source={{ uri: thumb }}
                          style={styles.pickerThumbImg}
                          contentFit="cover"
                          cachePolicy="memory-disk"
                        />
                      ) : null}
                    </View>
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text selectable={false} numberOfLines={1} style={styles.pickerRowTitle}>
                        {item.title}
                      </Text>
                      <Text selectable={false} style={styles.pickerRowSub}>
                        {item.media_type === 'tv' ? 'Series' : 'Film'}
                        {year ? ` · ${year}` : ''}
                      </Text>
                    </View>
                    <View style={[styles.checkPill, isAdded && styles.checkPillActive]}>
                      <Text
                        selectable={false}
                        style={[styles.checkPillText, isAdded && styles.checkPillTextActive]}
                      >
                        {isAdded ? 'Added ✓' : '+ Add'}
                      </Text>
                    </View>
                  </Pressable>
                );
              }}
            />
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.canvas,
  },
  headerBlock: {
    paddingTop: 12,
    paddingBottom: 12,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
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
  tabsRow: {
    paddingHorizontal: 16,
    gap: 8,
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
    backgroundColor: Palette.goldTint,
    borderColor: Palette.goldBorder,
  },
  tabText: {
    color: Palette.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  tabTextActive: {
    color: Palette.goldLight,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    gap: 14,
  },
  columnWrapper: {
    gap: 12,
  },
  emptyBox: {
    padding: 18,
    borderRadius: 16,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.border,
    alignItems: 'center',
  },
  emptyText: {
    color: Palette.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  customSection: {
    marginTop: 18,
    paddingTop: 18,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
    gap: 12,
  },
  customHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  customTitle: {
    color: Palette.textPrimary,
    fontSize: 18,
    fontWeight: '700',
  },
  customCard: {
    padding: 14,
    borderRadius: 18,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.border,
    gap: 12,
  },
  customCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  customCardTitle: {
    color: Palette.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  customCardCount: {
    color: Palette.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  smallActionBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: Palette.goldTint,
    borderWidth: 1,
    borderColor: Palette.goldBorder,
  },
  smallActionText: {
    color: Palette.goldLight,
    fontSize: 11,
    fontWeight: '700',
  },
  deleteListBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: Palette.coralTint,
    borderWidth: 1,
    borderColor: 'rgba(224, 122, 122, 0.35)',
  },
  deleteListText: {
    color: Palette.coral,
    fontSize: 11,
    fontWeight: '700',
  },
  customPosterStrip: {
    gap: 8,
  },
  miniPosterCard: {
    width: 68,
    aspectRatio: 2 / 3,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: Palette.cardElevated,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  miniPosterImg: {
    width: '100%',
    height: '100%',
  },
  miniPosterFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniPosterLetter: {
    color: Palette.textMuted,
    fontSize: 18,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: Palette.scrim,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  dialogCard: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 22,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    padding: 18,
    gap: 14,
  },
  dialogTitle: {
    color: Palette.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  dialogInput: {
    height: 44,
    borderRadius: 12,
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    paddingHorizontal: 12,
    color: Palette.textPrimary,
    fontSize: 14,
  },
  dialogActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 10,
  },
  cancelPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: Palette.surface,
  },
  cancelPillText: {
    color: Palette.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  pickerScreen: {
    flex: 1,
    backgroundColor: Palette.canvas,
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 12,
  },
  pickerTitle: {
    color: Palette.textPrimary,
    fontSize: 18,
    fontWeight: '700',
  },
  pickerSub: {
    color: Palette.textSecondary,
    fontSize: 12,
  },
  closeIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Palette.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerSearchBox: {
    marginHorizontal: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 42,
    borderRadius: 14,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    paddingHorizontal: 12,
  },
  pickerInput: {
    flex: 1,
    color: Palette.textPrimary,
    fontSize: 14,
    paddingVertical: 0,
  },
  pickerListContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 14,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  pickerRowAdded: {
    borderColor: Palette.goldBorder,
  },
  pickerThumb: {
    width: 42,
    height: 62,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: Palette.cardElevated,
  },
  pickerThumbImg: {
    width: '100%',
    height: '100%',
  },
  pickerRowTitle: {
    color: Palette.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  pickerRowSub: {
    color: Palette.textSecondary,
    fontSize: 12,
  },
  checkPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
  },
  checkPillActive: {
    backgroundColor: Palette.goldTint,
    borderColor: Palette.goldBorder,
  },
  checkPillText: {
    color: Palette.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  checkPillTextActive: {
    color: Palette.goldLight,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
