import { useNavigation } from 'expo-router';
import { useEffect, useRef } from 'react';

interface TabNavLike {
  isFocused?: () => boolean;
  addListener?: (event: string, listener: () => void) => () => void;
}

/**
 * Fires `onRepress` when the user taps the bottom tab bar button for a tab
 * that is already active, letting screens return to their root view and scroll to top.
 */
export function useOnTabRepress(onRepress: () => void) {
  const navigation = useNavigation() as unknown as TabNavLike;
  const callbackRef = useRef(onRepress);
  callbackRef.current = onRepress;

  useEffect(() => {
    if (!navigation?.addListener) return;
    const unsubscribe = navigation.addListener('tabPress', () => {
      if (navigation.isFocused?.()) {
        callbackRef.current();
      }
    });
    return unsubscribe;
  }, [navigation]);
}
