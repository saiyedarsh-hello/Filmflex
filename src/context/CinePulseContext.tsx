import { useRouter } from 'expo-router';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useWindowDimensions } from 'react-native';

import { AppAlert } from '@/components/AppAlertModal';
import { useAuth } from '@/context/AuthContext';
import { backendFetch } from '@/lib/backend-auth';
import { getMediaRouteTarget } from '@/lib/media-utils';
import {
  findHoveredRadialAction,
  getRadialActionLayout,
  type QuickActionId,
} from '@/lib/quick-actions-layout';
import { loadUserData, saveUserData } from '@/lib/storage';
import { playActionPring } from '@/lib/sound';
import type { CustomList, Media, UserMediaEntry } from '@/types/media';

function generateUuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function buildMediaSnapshot(media: Media) {
  return {
    id: media.id,
    tmdb_id: media.tmdb_id,
    media_type: media.media_type,
    title: media.title,
    poster_path: media.poster_path,
    backdrop_path: media.backdrop_path,
    release_date: media.release_date,
    genres: media.genres,
    vote_average: media.vote_average,
    runtime: media.runtime,
    imdb_id: media.imdb_id,
  };
}

function snapshotToMedia(mediaId: string, snapshot: Partial<Media> | null | undefined, fallbackType?: 'movie' | 'tv'): Media {
  const s = snapshot || {};
  const parsedType =
    s.media_type ||
    fallbackType ||
    (mediaId.startsWith('tv_') ? 'tv' : 'movie');
  const parsedTmdbId =
    typeof s.tmdb_id === 'number'
      ? s.tmdb_id
      : Number(mediaId.replace(/^(movie|tv)_/, '')) || 0;

  return {
    id: s.id || mediaId,
    tmdb_id: parsedTmdbId,
    media_type: parsedType,
    title: s.title || 'Untitled',
    poster_path: s.poster_path ?? undefined,
    backdrop_path: s.backdrop_path ?? undefined,
    overview: s.overview,
    release_date: s.release_date,
    genres: Array.isArray(s.genres) ? s.genres : [],
    vote_average: s.vote_average,
    runtime: s.runtime,
    imdb_id: s.imdb_id ?? undefined,
  };
}

interface LogMediaInput {
  media: Media;
  rating: number | null;
  rewatch: boolean;
  isFavorite: boolean;
}

export interface QuickActionsSession {
  media: Media;
  anchorX: number;
  anchorY: number;
  pointerX: number | null;
  pointerY: number | null;
  isHolding: boolean;
}

interface CinePulseContextValue {
  isHydrated: boolean;
  isHomeReady: boolean;
  markHomeReady: () => void;
  entries: UserMediaEntry[];
  entriesById: Record<string, UserMediaEntry>;
  customLists: CustomList[];
  logMedia: (input: LogMediaInput) => void;
  toggleWatchlist: (media: Media) => void;
  toggleFavorite: (media: Media) => void;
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
  recommendSheetMedia: Media | null;
  openRecommendSheet: (media: Media) => void;
  closeRecommendSheet: () => void;
  quickActions: QuickActionsSession | null;
  openQuickActions: (media: Media, anchor?: { x: number; y: number }) => void;
  updateQuickActionsPointer: (x: number, y: number) => void;
  subscribeQuickActionsPointer: (
    listener: (pt: { x: number; y: number } | null) => void
  ) => () => void;
  finishQuickActionsGesture: () => void;
  executeQuickAction: (actionId: QuickActionId, media: Media) => void;
  closeQuickActions: () => void;
}

const CinePulseContext = createContext<CinePulseContextValue | null>(null);

export function CinePulseProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const { user, requireAuth } = useAuth();

  const [isHydrated, setIsHydrated] = useState(false);
  const [isHomeReady, setIsHomeReady] = useState(false);
  const [entries, setEntries] = useState<UserMediaEntry[]>([]);
  const [customLists, setCustomLists] = useState<CustomList[]>([]);

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [logSheetMedia, setLogSheetMedia] = useState<Media | null>(null);
  const [recommendSheetMedia, setRecommendSheetMedia] = useState<Media | null>(null);
  const [quickActions, setQuickActions] = useState<QuickActionsSession | null>(null);

  const entriesRef = useRef(entries);
  const customListsRef = useRef(customLists);
  const quickActionsRef = useRef(quickActions);
  const quickActionsPointerRef = useRef<{ x: number; y: number } | null>(null);
  const pointerListenersRef = useRef<Set<(pt: { x: number; y: number } | null) => void>>(
    new Set()
  );
  entriesRef.current = entries;
  customListsRef.current = customLists;
  quickActionsRef.current = quickActions;

  useEffect(() => {
    let active = true;

    if (!user?.id) {
      setEntries([]);
      setCustomLists([]);
      setLogSheetMedia(null);
      setRecommendSheetMedia(null);
      setQuickActions(null);
      setIsHydrated(true);
      return () => {
        active = false;
      };
    }

    const syncFromCloud = async () => {
      setIsHydrated(false);
      const localData = await loadUserData();

      try {
        const res = await backendFetch<{
          entries: Array<{
            media_id: string;
            media_type: 'movie' | 'tv';
            status: UserMediaEntry['status'];
            rating: number | null;
            is_favorite: boolean;
            rewatch_count: number;
            media_snapshot: Partial<Media>;
            updated_at: string;
          }>;
          customLists: Array<{
            id: string;
            name: string;
            createdAt: string;
            items: Array<{
              media_id: string;
              media_snapshot: Partial<Media>;
            }>;
          }>;
        }>('/api/entries');

        if (!active) return;

        if (!res.ok || !res.data) {
          setEntries(localData.entries);
          setCustomLists(localData.customLists);
          setIsHydrated(true);
          return;
        }

        const remoteEntries = res.data.entries || [];
        const remoteLists = res.data.customLists || [];
        const hasRemoteData = remoteEntries.length > 0 || remoteLists.length > 0;

        if (
          !hasRemoteData &&
          (localData.entries.length > 0 || localData.customLists.length > 0)
        ) {
          await backendFetch('/api/entries', {
            method: 'POST',
            body: {
              entries: localData.entries.map((entry) => ({
                media_id: entry.mediaId,
                media_type: entry.media.media_type,
                status: entry.status,
                rating: entry.rating,
                is_favorite: entry.isFavorite,
                rewatch_count: entry.rewatchCount,
                media_snapshot: buildMediaSnapshot(entry.media),
                updated_at: entry.updatedAt,
              })),
              customLists: localData.customLists.map((list) => ({
                id: /^[0-9a-f-]{36}$/i.test(list.id) ? list.id : generateUuid(),
                name: list.name,
                created_at: list.createdAt,
                items: list.items.map((media) => ({
                  media_id: media.id,
                  media_snapshot: buildMediaSnapshot(media),
                })),
              })),
            },
          });

          if (!active) return;
          setEntries(localData.entries);
          setCustomLists(localData.customLists);
          saveUserData({ entries: [], customLists: [] }).catch(() => {});
          setIsHydrated(true);
          return;
        }

        const parsedEntries: UserMediaEntry[] = remoteEntries.map((row) => ({
          mediaId: row.media_id,
          status: row.status,
          rating:
            row.rating !== null && row.rating !== undefined ? Number(row.rating) : null,
          isFavorite: Boolean(row.is_favorite),
          rewatchCount: Number(row.rewatch_count || 0),
          updatedAt: row.updated_at || new Date().toISOString(),
          media: snapshotToMedia(row.media_id, row.media_snapshot, row.media_type),
        }));

        const parsedLists: CustomList[] = remoteLists.map((listRow) => ({
          id: listRow.id,
          name: listRow.name,
          createdAt: listRow.createdAt || new Date().toISOString(),
          items: (listRow.items || []).map((item) =>
            snapshotToMedia(item.media_id, item.media_snapshot)
          ),
        }));

        setEntries(parsedEntries);
        setCustomLists(parsedLists);
      } catch {
        // Fallback cleanly without crashing if offline
      } finally {
        if (active) setIsHydrated(true);
      }
    };

    void syncFromCloud();

    return () => {
      active = false;
    };
  }, [user?.id]);

  const persistEntryRemote = useCallback(
    (entry: UserMediaEntry) => {
      if (!user?.id) return;
      void backendFetch('/api/entries', {
        method: 'PUT',
        body: {
          media_id: entry.mediaId,
          media_type: entry.media.media_type,
          status: entry.status,
          rating: entry.rating,
          is_favorite: entry.isFavorite,
          rewatch_count: entry.rewatchCount,
          media_snapshot: buildMediaSnapshot(entry.media),
          updated_at: entry.updatedAt,
        },
      });
    },
    [user?.id]
  );

  const markHomeReady = useCallback(() => {
    setIsHomeReady(true);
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
      if (!requireAuth('Sign in to rate and log movies & TV shows.')) return;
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
      persistEntryRemote(nextEntry);
      playActionPring();
    },
    [persistEntryRemote, requireAuth]
  );

  const toggleWatchlist = useCallback(
    (media: Media) => {
      if (!requireAuth('Sign in to save titles to your Watchlist.')) return;
      const now = new Date().toISOString();
      const current = entriesRef.current;
      const existing = current.find((e) => e.mediaId === media.id);

      let nextEntries: UserMediaEntry[];
      if (existing?.status === 'watchlist') {
        nextEntries = current.filter((e) => e.mediaId !== media.id);
        setEntries(nextEntries);
        if (user?.id) {
          void backendFetch(`/api/entries?mediaId=${encodeURIComponent(media.id)}`, {
            method: 'DELETE',
          });
        }
        return;
      }

      const nextEntry: UserMediaEntry = existing
        ? { ...existing, status: 'watchlist', updatedAt: now, media }
        : {
            mediaId: media.id,
            status: 'watchlist',
            rating: null,
            isFavorite: false,
            rewatchCount: 0,
            updatedAt: now,
            media,
          };

      nextEntries = existing
        ? current.map((e) => (e.mediaId === media.id ? nextEntry : e))
        : [nextEntry, ...current];

      setEntries(nextEntries);
      persistEntryRemote(nextEntry);
      playActionPring();
    },
    [persistEntryRemote, requireAuth, user?.id]
  );

  const toggleFavorite = useCallback(
    (media: Media) => {
      if (!requireAuth('Sign in to mark movies & TV shows as favorites.')) return;
      const now = new Date().toISOString();
      const current = entriesRef.current;
      const existing = current.find((e) => e.mediaId === media.id);

      const nextEntry: UserMediaEntry = existing
        ? { ...existing, isFavorite: !existing.isFavorite, updatedAt: now, media }
        : {
            mediaId: media.id,
            status: 'watched',
            rating: null,
            isFavorite: true,
            rewatchCount: 0,
            updatedAt: now,
            media,
          };

      const nextEntries = existing
        ? current.map((e) => (e.mediaId === media.id ? nextEntry : e))
        : [nextEntry, ...current];

      setEntries(nextEntries);
      persistEntryRemote(nextEntry);
      if (nextEntry.isFavorite) {
        playActionPring();
      }
    },
    [persistEntryRemote, requireAuth]
  );

  const removeEntry = useCallback(
    (mediaId: string) => {
      if (!requireAuth('Sign in to manage your list.')) return;
      const nextEntries = entriesRef.current.filter((e) => e.mediaId !== mediaId);
      setEntries(nextEntries);
      if (user?.id) {
        void backendFetch(`/api/entries?mediaId=${encodeURIComponent(mediaId)}`, {
          method: 'DELETE',
        });
      }
    },
    [requireAuth, user?.id]
  );

  const createCustomList = useCallback(
    (name: string): CustomList | null => {
      if (!requireAuth('Sign in to create custom lists.')) return null;
      const trimmed = name.trim();
      if (!trimmed || !user?.id) return null;
      const newList: CustomList = {
        id: generateUuid(),
        name: trimmed,
        items: [],
        createdAt: new Date().toISOString(),
      };
      const nextLists = [newList, ...customListsRef.current];
      setCustomLists(nextLists);

      void backendFetch('/api/lists', {
        method: 'POST',
        body: {
          id: newList.id,
          name: newList.name,
          created_at: newList.createdAt,
        },
      });
      return newList;
    },
    [requireAuth, user?.id]
  );

  const deleteCustomList = useCallback(
    (listId: string) => {
      if (!requireAuth('Sign in to manage custom lists.')) return;
      const nextLists = customListsRef.current.filter((l) => l.id !== listId);
      setCustomLists(nextLists);
      if (user?.id) {
        void backendFetch(`/api/lists?id=${encodeURIComponent(listId)}`, {
          method: 'DELETE',
        });
      }
    },
    [requireAuth, user?.id]
  );

  const toggleMediaInCustomList = useCallback(
    (listId: string, media: Media) => {
      if (!requireAuth('Sign in to add titles to custom lists.')) return;
      const targetList = customListsRef.current.find((l) => l.id === listId);
      const exists = Boolean(targetList?.items.some((item) => item.id === media.id));

      const nextLists = customListsRef.current.map((list) => {
        if (list.id !== listId) return list;
        return {
          ...list,
          items: exists
            ? list.items.filter((item) => item.id !== media.id)
            : [media, ...list.items],
        };
      });
      setCustomLists(nextLists);

      void backendFetch('/api/lists/items', {
        method: 'POST',
        body: {
          list_id: listId,
          media_id: media.id,
          media_snapshot: buildMediaSnapshot(media),
          remove: exists,
        },
      });

      if (!exists) {
        playActionPring();
      }
    },
    [requireAuth]
  );

  const openSearch = useCallback(() => setIsSearchOpen(true), []);
  const closeSearch = useCallback(() => setIsSearchOpen(false), []);
  const openLogSheet = useCallback(
    (media: Media) => {
      if (!requireAuth('Sign in to rate and log movies & TV shows.')) return;
      setLogSheetMedia(media);
    },
    [requireAuth]
  );
  const closeLogSheet = useCallback(() => setLogSheetMedia(null), []);
  const openRecommendSheet = useCallback(
    (media: Media) => {
      if (!requireAuth('Sign in to recommend movies & shows to friends.')) return;
      setRecommendSheetMedia(media);
    },
    [requireAuth]
  );
  const closeRecommendSheet = useCallback(() => setRecommendSheetMedia(null), []);

  const notifyPointerListeners = useCallback((pt: { x: number; y: number } | null) => {
    pointerListenersRef.current.forEach((listener) => listener(pt));
  }, []);

  const closeQuickActions = useCallback(() => {
    quickActionsPointerRef.current = null;
    notifyPointerListeners(null);
    setQuickActions(null);
  }, [notifyPointerListeners]);

  const openQuickActions = useCallback(
    (media: Media, anchor?: { x: number; y: number }) => {
      quickActionsPointerRef.current = null;
      notifyPointerListeners(null);
      setQuickActions({
        media,
        anchorX: anchor?.x ?? screenWidth / 2,
        anchorY: anchor?.y ?? screenHeight / 2,
        pointerX: null,
        pointerY: null,
        isHolding: Boolean(anchor),
      });
    },
    [notifyPointerListeners, screenWidth, screenHeight]
  );

  const updateQuickActionsPointer = useCallback(
    (x: number, y: number) => {
      const nextPt = { x, y };
      quickActionsPointerRef.current = nextPt;
      notifyPointerListeners(nextPt);
    },
    [notifyPointerListeners]
  );

  const subscribeQuickActionsPointer = useCallback(
    (listener: (pt: { x: number; y: number } | null) => void) => {
      pointerListenersRef.current.add(listener);
      listener(quickActionsPointerRef.current);
      return () => {
        pointerListenersRef.current.delete(listener);
      };
    },
    []
  );

  const executeQuickAction = useCallback(
    (actionId: QuickActionId, media: Media) => {
      closeQuickActions();
      if (actionId === 'details') {
        router.push(getMediaRouteTarget(media));
        return;
      }
      if (!requireAuth('Sign in to save, rate, or manage your lists.')) {
        return;
      }
      if (actionId === 'rate') {
        openLogSheet(media);
        return;
      }
      if (actionId === 'recommend') {
        openRecommendSheet(media);
        return;
      }
      if (actionId === 'watchlist') {
        toggleWatchlist(media);
        return;
      }
      if (actionId === 'favorite') {
        toggleFavorite(media);
        return;
      }
      if (actionId === 'unlist') {
        AppAlert.alert(
          'Unlist Title?',
          `Remove "${media.title}" from your list?`,
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Unlist',
              style: 'destructive',
              onPress: () => removeEntry(media.id),
            },
          ]
        );
      }
    },
    [
      closeQuickActions,
      openLogSheet,
      openRecommendSheet,
      removeEntry,
      requireAuth,
      router,
      toggleFavorite,
      toggleWatchlist,
    ]
  );

  const finishQuickActionsGesture = useCallback(() => {
    const session = quickActionsRef.current;
    if (!session) return;

    const entry = entriesRef.current.find((e) => e.mediaId === session.media.id);
    const { buttons } = getRadialActionLayout({
      isInList: Boolean(entry),
      isWatchlisted: entry?.status === 'watchlist',
      isFavorite: Boolean(entry?.isFavorite),
      anchorX: session.anchorX,
      anchorY: session.anchorY,
      screenWidth,
      screenHeight,
    });

    const pt = quickActionsPointerRef.current;
    const movedDist =
      pt !== null ? Math.hypot(pt.x - session.anchorX, pt.y - session.anchorY) : 0;
    const hovered =
      pt !== null && movedDist >= 18
        ? findHoveredRadialAction(buttons, pt.x, pt.y)
        : null;
    if (hovered) {
      executeQuickAction(hovered.id, session.media);
      return;
    }

    // Close the menu as soon as the user lifts their finger off the screen
    closeQuickActions();
  }, [closeQuickActions, executeQuickAction, screenHeight, screenWidth]);

  const value = useMemo<CinePulseContextValue>(
    () => ({
      isHydrated,
      isHomeReady,
      markHomeReady,
      entries,
      entriesById,
      customLists,
      logMedia,
      toggleWatchlist,
      toggleFavorite,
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
      recommendSheetMedia,
      openRecommendSheet,
      closeRecommendSheet,
      quickActions,
      openQuickActions,
      updateQuickActionsPointer,
      subscribeQuickActionsPointer,
      finishQuickActionsGesture,
      executeQuickAction,
      closeQuickActions,
    }),
    [
      isHydrated,
      isHomeReady,
      markHomeReady,
      entries,
      entriesById,
      customLists,
      logMedia,
      toggleWatchlist,
      toggleFavorite,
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
      recommendSheetMedia,
      openRecommendSheet,
      closeRecommendSheet,
      quickActions,
      openQuickActions,
      updateQuickActionsPointer,
      subscribeQuickActionsPointer,
      finishQuickActionsGesture,
      executeQuickAction,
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
