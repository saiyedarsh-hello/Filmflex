import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { loadUserData, saveUserData } from '@/lib/storage';
import type { CustomList, Media, UserMediaEntry } from '@/types/media';

interface LogMediaInput {
  media: Media;
  rating: number | null;
  rewatch: boolean;
  isFavorite: boolean;
}

interface CinePulseContextValue {
  isHydrated: boolean;
  entries: UserMediaEntry[];
  entriesById: Record<string, UserMediaEntry>;
  customLists: CustomList[];
  logMedia: (input: LogMediaInput) => void;
  toggleWatchlist: (media: Media) => void;
  removeEntry: (mediaId: string) => void;
  createCustomList: (name: string) => CustomList | null;
  deleteCustomList: (listId: string) => void;
  toggleMediaInCustomList: (listId: string, media: Media) => void;
  isSearchOpen: boolean;
  openSearch: () => void;
  closeSearch: () => void;
  logSheetMedia: Media | null;
  openLogSheet: (media: Media) => void;
  closeLogSheet: () => void;
  quickActionsMedia: Media | null;
  openQuickActions: (media: Media) => void;
  closeQuickActions: () => void;
}

const CinePulseContext = createContext<CinePulseContextValue | null>(null);

export function CinePulseProvider({ children }: { children: React.ReactNode }) {
  const [isHydrated, setIsHydrated] = useState(false);
  const [entries, setEntries] = useState<UserMediaEntry[]>([]);
  const [customLists, setCustomLists] = useState<CustomList[]>([]);

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [logSheetMedia, setLogSheetMedia] = useState<Media | null>(null);
  const [quickActionsMedia, setQuickActionsMedia] = useState<Media | null>(null);

  const entriesRef = useRef(entries);
  const customListsRef = useRef(customLists);
  entriesRef.current = entries;
  customListsRef.current = customLists;

  useEffect(() => {
    let active = true;
    loadUserData().then((data) => {
      if (!active) return;
      setEntries(data.entries);
      setCustomLists(data.customLists);
      setIsHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const persist = useCallback((nextEntries: UserMediaEntry[], nextLists: CustomList[]) => {
    saveUserData({ entries: nextEntries, customLists: nextLists });
  }, []);

  const entriesById = useMemo(() => {
    const map: Record<string, UserMediaEntry> = {};
    for (const entry of entries) {
      map[entry.mediaId] = entry;
    }
    return map;
  }, [entries]);

  const logMedia = useCallback(
    ({ media, rating, rewatch, isFavorite }: LogMediaInput) => {
      const now = new Date().toISOString();
      const current = entriesRef.current;
      const existing = current.find((e) => e.mediaId === media.id);

      const nextEntry: UserMediaEntry = existing
        ? {
            ...existing,
            status: existing.status === 'watching' ? 'watching' : 'watched',
            rating,
            isFavorite,
            rewatchCount: rewatch ? existing.rewatchCount + 1 : existing.rewatchCount,
            updatedAt: now,
            media: { ...existing.media, ...media },
          }
        : {
            mediaId: media.id,
            status: 'watched',
            rating,
            isFavorite,
            rewatchCount: rewatch ? 1 : 0,
            updatedAt: now,
            media,
          };

      const nextEntries = [nextEntry, ...current.filter((e) => e.mediaId !== media.id)];
      setEntries(nextEntries);
      persist(nextEntries, customListsRef.current);
    },
    [persist]
  );

  const toggleWatchlist = useCallback(
    (media: Media) => {
      const now = new Date().toISOString();
      const current = entriesRef.current;
      const existing = current.find((e) => e.mediaId === media.id);

      let nextEntries: UserMediaEntry[];
      if (existing?.status === 'watchlist') {
        nextEntries = current.filter((e) => e.mediaId !== media.id);
      } else if (existing) {
        nextEntries = current.map((e) =>
          e.mediaId === media.id ? { ...e, status: 'watchlist', updatedAt: now, media } : e
        );
      } else {
        const entry: UserMediaEntry = {
          mediaId: media.id,
          status: 'watchlist',
          rating: null,
          isFavorite: false,
          rewatchCount: 0,
          updatedAt: now,
          media,
        };
        nextEntries = [entry, ...current];
      }

      setEntries(nextEntries);
      persist(nextEntries, customListsRef.current);
    },
    [persist]
  );

  const removeEntry = useCallback(
    (mediaId: string) => {
      const nextEntries = entriesRef.current.filter((e) => e.mediaId !== mediaId);
      setEntries(nextEntries);
      persist(nextEntries, customListsRef.current);
    },
    [persist]
  );

  const createCustomList = useCallback(
    (name: string): CustomList | null => {
      const trimmed = name.trim();
      if (!trimmed) return null;
      const newList: CustomList = {
        id: `list_${Date.now()}`,
        name: trimmed,
        items: [],
        createdAt: new Date().toISOString(),
      };
      const nextLists = [newList, ...customListsRef.current];
      setCustomLists(nextLists);
      persist(entriesRef.current, nextLists);
      return newList;
    },
    [persist]
  );

  const deleteCustomList = useCallback(
    (listId: string) => {
      const nextLists = customListsRef.current.filter((l) => l.id !== listId);
      setCustomLists(nextLists);
      persist(entriesRef.current, nextLists);
    },
    [persist]
  );

  const toggleMediaInCustomList = useCallback(
    (listId: string, media: Media) => {
      const nextLists = customListsRef.current.map((list) => {
        if (list.id !== listId) return list;
        const exists = list.items.some((item) => item.id === media.id);
        return {
          ...list,
          items: exists
            ? list.items.filter((item) => item.id !== media.id)
            : [media, ...list.items],
        };
      });
      setCustomLists(nextLists);
      persist(entriesRef.current, nextLists);
    },
    [persist]
  );

  const openSearch = useCallback(() => setIsSearchOpen(true), []);
  const closeSearch = useCallback(() => setIsSearchOpen(false), []);
  const openLogSheet = useCallback((media: Media) => setLogSheetMedia(media), []);
  const closeLogSheet = useCallback(() => setLogSheetMedia(null), []);
  const openQuickActions = useCallback((media: Media) => setQuickActionsMedia(media), []);
  const closeQuickActions = useCallback(() => setQuickActionsMedia(null), []);

  const value = useMemo<CinePulseContextValue>(
    () => ({
      isHydrated,
      entries,
      entriesById,
      customLists,
      logMedia,
      toggleWatchlist,
      removeEntry,
      createCustomList,
      deleteCustomList,
      toggleMediaInCustomList,
      isSearchOpen,
      openSearch,
      closeSearch,
      logSheetMedia,
      openLogSheet,
      closeLogSheet,
      quickActionsMedia,
      openQuickActions,
      closeQuickActions,
    }),
    [
      isHydrated,
      entries,
      entriesById,
      customLists,
      logMedia,
      toggleWatchlist,
      removeEntry,
      createCustomList,
      deleteCustomList,
      toggleMediaInCustomList,
      isSearchOpen,
      openSearch,
      closeSearch,
      logSheetMedia,
      openLogSheet,
      closeLogSheet,
      quickActionsMedia,
      openQuickActions,
      closeQuickActions,
    ]
  );

  return <CinePulseContext.Provider value={value}>{children}</CinePulseContext.Provider>;
}

export function useCinePulse(): CinePulseContextValue {
  const ctx = useContext(CinePulseContext);
  if (!ctx) {
    throw new Error('useCinePulse must be used within CinePulseProvider');
  }
  return ctx;
}
