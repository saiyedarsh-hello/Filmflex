import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() || '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() || '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

const SESSION_FILE = 'cinepulse-auth-session-v1.json';

async function readSessionStore(): Promise<Record<string, string>> {
  if (Platform.OS === 'web') {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(SESSION_FILE) : null;
      return raw ? (JSON.parse(raw) as Record<string, string>) : {};
    } catch {
      return {};
    }
  }

  try {
    const file = new File(Paths.document, SESSION_FILE);
    if (!file.exists) return {};
    const text = await file.text();
    return text ? (JSON.parse(text) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

async function writeSessionStore(store: Record<string, string>): Promise<void> {
  const payload = JSON.stringify(store);
  if (Platform.OS === 'web') {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(SESSION_FILE, payload);
      }
    } catch {
      // Ignore web storage quota failures
    }
    return;
  }

  try {
    const file = new File(Paths.document, SESSION_FILE);
    await file.write(payload);
  } catch {
    // Ignore native write errors
  }
}

const expoAuthStorage = {
  getItem: async (key: string): Promise<string | null> => {
    const store = await readSessionStore();
    return store[key] ?? null;
  },
  setItem: async (key: string, value: string): Promise<void> => {
    const store = await readSessionStore();
    store[key] = value;
    await writeSessionStore(store);
  },
  removeItem: async (key: string): Promise<void> => {
    const store = await readSessionStore();
    delete store[key];
    await writeSessionStore(store);
  },
};

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        storage: expoAuthStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  : null;
