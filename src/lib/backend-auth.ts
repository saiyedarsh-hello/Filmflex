import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { getApiBaseUrl } from '@/lib/api-url';
import { reportNetworkFailure, reportNetworkSuccess } from '@/lib/network';

export interface AuthUser {
  id: string;
  email: string;
}

export interface StoredAuthSession {
  token: string;
  user: AuthUser;
}

const AUTH_SESSION_FILE = 'filmflex-auth-session-v1.json';
let cachedToken: string | null = null;

export function getActiveAuthToken(): string | null {
  return cachedToken;
}

export function setActiveAuthToken(token: string | null) {
  cachedToken = token;
}

export async function readStoredAuthSession(): Promise<StoredAuthSession | null> {
  if (Platform.OS === 'web') {
    try {
      const raw =
        typeof localStorage !== 'undefined' ? localStorage.getItem(AUTH_SESSION_FILE) : null;
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<StoredAuthSession>;
      if (parsed?.token && parsed?.user?.id && parsed?.user?.email) {
        cachedToken = parsed.token;
        return parsed as StoredAuthSession;
      }
      return null;
    } catch {
      return null;
    }
  }

  try {
    const file = new File(Paths.document, AUTH_SESSION_FILE);
    if (!file.exists) return null;
    const text = await file.text();
    if (!text) return null;
    const parsed = JSON.parse(text) as Partial<StoredAuthSession>;
    if (parsed?.token && parsed?.user?.id && parsed?.user?.email) {
      cachedToken = parsed.token;
      return parsed as StoredAuthSession;
    }
    return null;
  } catch {
    return null;
  }
}

export async function saveStoredAuthSession(session: StoredAuthSession): Promise<void> {
  cachedToken = session.token;
  const payload = JSON.stringify(session);

  if (Platform.OS === 'web') {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(AUTH_SESSION_FILE, payload);
      }
    } catch {
      // Ignore storage errors
    }
    return;
  }

  try {
    const file = new File(Paths.document, AUTH_SESSION_FILE);
    await file.write(payload);
  } catch {
    // Ignore native write errors
  }
}

export async function clearStoredAuthSession(): Promise<void> {
  cachedToken = null;
  if (Platform.OS === 'web') {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(AUTH_SESSION_FILE);
      }
    } catch {
      // Ignore
    }
    return;
  }

  try {
    const file = new File(Paths.document, AUTH_SESSION_FILE);
    if (file.exists) {
      await file.delete();
    }
  } catch {
    // Ignore native delete errors
  }
}

export interface BackendResponse<T> {
  ok: boolean;
  status: number;
  data: T | null;
  error?: string;
}

export async function backendFetch<T>(
  path: string,
  options?: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
    token?: string | null;
    timeoutMs?: number;
    skipNetworkFailureReport?: boolean;
  }
): Promise<BackendResponse<T>> {
  const baseUrl = getApiBaseUrl();
  const token = options?.token !== undefined ? options.token : cachedToken;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options?.timeoutMs ?? 25000);

  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (options?.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch(`${baseUrl}${path}`, {
      method: options?.method ?? 'GET',
      headers,
      body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });

    reportNetworkSuccess();

    let json: (T & { error?: string }) | null = null;
    try {
      json = (await res.json()) as T & { error?: string };
    } catch {
      json = null;
    }

    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        data: json,
        error: json?.error || `Request failed (${res.status})`,
      };
    }

    return {
      ok: true,
      status: res.status,
      data: json,
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    if (!isAbort && !options?.skipNetworkFailureReport) {
      reportNetworkFailure();
    }
    return {
      ok: false,
      status: 0,
      data: null,
      error: isAbort
        ? 'FilmFlex server took too long to respond. Please try again.'
        : 'Unable to reach FilmFlex server. Check your connection.',
    };
  } finally {
    clearTimeout(timeout);
  }
}
