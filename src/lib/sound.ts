import { Platform } from 'react-native';

import { loadSoundEnabled, saveSoundEnabled } from '@/lib/storage';

type ExpoAudioPlayer = {
  play: () => void;
  seekTo: (seconds: number) => Promise<void>;
  volume?: number;
};

type ExpoAudioModule = {
  createAudioPlayer?: (source: unknown) => ExpoAudioPlayer;
  setAudioModeAsync?: (mode: {
    playsInSilentMode?: boolean;
    interruptionMode?: string;
    interruptionModeAndroid?: string;
  }) => Promise<void>;
};

let cachedPlayer: ExpoAudioPlayer | null = null;
let audioModeConfigured = false;
let lastPlayedAt = 0;
let soundEnabled = true;

export async function hydrateSoundPreference(): Promise<boolean> {
  const enabled = await loadSoundEnabled();
  soundEnabled = enabled;
  return enabled;
}

export function getSoundEnabled(): boolean {
  return soundEnabled;
}

export async function setSoundEnabled(enabled: boolean): Promise<void> {
  soundEnabled = enabled;
  await saveSoundEnabled(enabled);
  if (enabled) {
    playActionPring();
  }
}

function getPringPlayer(): ExpoAudioPlayer | null {
  if (cachedPlayer) return cachedPlayer;
  try {
    // Dynamic require so TypeScript & older binaries stay safe until native rebuild
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const expoAudio = require('expo-audio') as ExpoAudioModule;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const pringAsset = require('../../assets/sounds/pring.wav');
    if (!expoAudio?.createAudioPlayer || !pringAsset) return null;

    if (!audioModeConfigured && expoAudio.setAudioModeAsync) {
      audioModeConfigured = true;
      void expoAudio
        .setAudioModeAsync({
          playsInSilentMode: false,
          interruptionMode: 'mixWithOthers',
          interruptionModeAndroid: 'duckOthers',
        })
        .catch(() => {});
    }

    const player = expoAudio.createAudioPlayer(pringAsset);
    player.volume = 0.72;
    cachedPlayer = player;
    return player;
  } catch {
    return null;
  }
}

/**
 * Plays a crisp Pinterest-style glassy "pring" chime whenever the user rates,
 * logs, wishlists, favorites, or recommends a title (unless muted in Settings).
 */
export function playActionPring(): void {
  if (Platform.OS === 'web' || !soundEnabled) return;
  const now = Date.now();
  if (now - lastPlayedAt < 90) return;
  lastPlayedAt = now;

  try {
    const player = getPringPlayer();
    if (!player) return;
    void player
      .seekTo(0)
      .then(() => {
        player.play();
      })
      .catch(() => {
        try {
          player.play();
        } catch {
          // Ignore playback errors gracefully
        }
      });
  } catch {
    // Fail silently if native audio module is not linked yet
  }
}
