import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { getApiBaseUrl } from '@/lib/api-url';

export interface NetworkState {
  isOffline: boolean;
  isChecking: boolean;
  reconnectTick: number;
}

const PROBE_TIMEOUT_MS = 3500;
const OFFLINE_RECHECK_MS = 5000;

let currentState: NetworkState = {
  isOffline: false,
  isChecking: false,
  reconnectTick: 0,
};

let inFlightProbe: Promise<boolean> | null = null;
const listeners = new Set<(state: NetworkState) => void>();

function emitState(partial: Partial<NetworkState>) {
  const next: NetworkState = { ...currentState, ...partial };
  if (
    next.isOffline === currentState.isOffline &&
    next.isChecking === currentState.isChecking &&
    next.reconnectTick === currentState.reconnectTick
  ) {
    return;
  }
  currentState = next;
  listeners.forEach((listener) => listener(currentState));
}

async function fetchWithTimeout(url: string, method: 'HEAD' | 'GET'): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method,
      cache: 'no-store',
      signal: controller.signal,
    });
    return response.status < 500;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export function reportNetworkSuccess() {
  const wasOffline = currentState.isOffline;
  emitState({
    isOffline: false,
    isChecking: false,
    reconnectTick: wasOffline ? currentState.reconnectTick + 1 : currentState.reconnectTick,
  });
}

export async function probeConnectivity(): Promise<boolean> {
  if (inFlightProbe) return inFlightProbe;

  emitState({ isChecking: true });

  inFlightProbe = (async () => {
    try {
      let online = await fetchWithTimeout('https://clients3.google.com/generate_204', 'GET');
      if (!online) {
        const baseUrl = getApiBaseUrl();
        online = await fetchWithTimeout(
          `${baseUrl}/api/tmdb/trending?type=movie&category=popular`,
          'HEAD'
        );
      }

      const wasOffline = currentState.isOffline;
      emitState({
        isOffline: !online,
        isChecking: false,
        reconnectTick:
          wasOffline && online ? currentState.reconnectTick + 1 : currentState.reconnectTick,
      });
      return online;
    } finally {
      inFlightProbe = null;
    }
  })();

  return inFlightProbe;
}

export function reportNetworkFailure() {
  void probeConnectivity();
}

export function useNetworkStatus() {
  const [state, setState] = useState<NetworkState>(currentState);

  useEffect(() => {
    listeners.add(setState);
    setState(currentState);
    return () => {
      listeners.delete(setState);
    };
  }, []);

  useEffect(() => {
    void probeConnectivity();

    const sub = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active') {
        void probeConnectivity();
      }
    });

    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!state.isOffline) return;
    const interval = setInterval(() => {
      if (AppState.currentState === 'active') {
        void probeConnectivity();
      }
    }, OFFLINE_RECHECK_MS);
    return () => clearInterval(interval);
  }, [state.isOffline]);

  const retry = useCallback(() => {
    return probeConnectivity();
  }, []);

  return {
    isOffline: state.isOffline,
    isChecking: state.isChecking,
    reconnectTick: state.reconnectTick,
    retry,
  };
}
