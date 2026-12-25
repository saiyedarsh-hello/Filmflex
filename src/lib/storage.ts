import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import type { CustomList, Media, UserMediaEntry } from '@/types/media';

export interface PersistedUserData {
  entries: UserMediaEntry[];
  customLists: CustomList[];
}

export interface PersistedFeedCache {
  popularMovies: Media[];
  popularShows: Media[];
  recentMovies: Media[];
  cachedAt: number;
}

const USER_DATA_FILE = 'cinepulse-user-data-v1.json';
const FEED_CACHE_FILE = 'cinepulse-feed-cache-v1.json';

const DEFAULT_USER_DATA: PersistedUserData = {
  entries: [],
  customLists: [],
};

async function readJsonFile<T>(fileName: string, fallback: T): Promise<T> {
  if (Platform.OS === 'web') {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(fileName) : null;
      return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      return fallback;
    }
  }

  try {
    const file = new File(Paths.document, fileName);
    if (!file.exists) {
      return fallback;
    }
    const text = await file.text();
    if (!text) return fallback;
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
}

async function writeJsonFile<T>(fileName: string, data: T): Promise<void> {
  const payload = JSON.stringify(data);
  if (Platform.OS === 'web') {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(fileName, payload);
      }
    } catch {
      // Ignore web quota errors
    }
    return;
  }

  try {
    const file = new File(Paths.document, fileName);
    await file.write(payload);
  } catch {
    // Ignore storage write failures cleanly
  }
}

export async function loadUserData(): Promise<PersistedUserData> {
  const data = await readJsonFile<Partial<PersistedUserData>>(USER_DATA_FILE, DEFAULT_USER_DATA);
  return {
    entries: Array.isArray(data.entries) ? data.entries : [],
    customLists: Array.isArray(data.customLists) ? data.customLists : [],
  };
}

export async function saveUserData(data: PersistedUserData): Promise<void> {
  await writeJsonFile(USER_DATA_FILE, data);
}

export async function loadFeedCache(): Promise<PersistedFeedCache | null> {
  const cache = await readJsonFile<PersistedFeedCache | null>(FEED_CACHE_FILE, null);
  if (!cache || !Array.isArray(cache.popularMovies)) return null;
  return cache;
}

export async function saveFeedCache(cache: PersistedFeedCache): Promise<void> {
  await writeJsonFile(FEED_CACHE_FILE, cache);
}

export async function loadSeenRecCounts(userId: string): Promise<Record<string, number>> {
  const safeId = userId.replace(/[^a-zA-Z0-9_-]/g, '');
  const data = await readJsonFile<Record<string, number>>(
    `cinepulse-seen-recs-v1-${safeId}.json`,
    {}
  );
  return data && typeof data === 'object' ? data : {};
}

export async function saveSeenRecCounts(
  userId: string,
  counts: Record<string, number>
): Promise<void> {
  const safeId = userId.replace(/[^a-zA-Z0-9_-]/g, '');
  await writeJsonFile(`cinepulse-seen-recs-v1-${safeId}.json`, counts);
}

const SOUND_PREF_FILE = 'filmflex-sound-settings-v1.json';

export async function loadSoundEnabled(): Promise<boolean> {
  const pref = await readJsonFile<{ enabled?: boolean }>(SOUND_PREF_FILE, {
    enabled: true,
  });
  return pref?.enabled !== false;
}

export async function saveSoundEnabled(enabled: boolean): Promise<void> {
  await writeJsonFile(SOUND_PREF_FILE, { enabled });
}

export async function loadNotifiedRecIds(userId: string): Promise<string[] | null> {
  const safeId = userId.replace(/[^a-zA-Z0-9_-]/g, '');
  const data = await readJsonFile<string[] | null>(
    `filmflex-notified-recs-v1-${safeId}.json`,
    null
  );
  return Array.isArray(data) ? data : null;
}

export async function saveNotifiedRecIds(
  userId: string,
  ids: string[]
): Promise<void> {
  const safeId = userId.replace(/[^a-zA-Z0-9_-]/g, '');
  await writeJsonFile(`filmflex-notified-recs-v1-${safeId}.json`, ids.slice(-200));
}
