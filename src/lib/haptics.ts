import { Platform, Vibration } from 'react-native';

export type HapticStyle = 'tick' | 'tap' | 'confirm';

const DURATION_BY_STYLE: Record<HapticStyle, number> = {
  tick: 8,
  tap: 12,
  confirm: 20,
};

/**
 * Lightweight tactile pulse using React Native Vibration (Android has VIBRATE permission).
 * Fails silently on platforms/devices that disallow vibration.
 */
export function triggerHaptic(style: HapticStyle = 'tap') {
  if (Platform.OS === 'web') return;
  try {
    Vibration.vibrate(DURATION_BY_STYLE[style]);
  } catch {
    // Ignore haptic failures gracefully
  }
}
