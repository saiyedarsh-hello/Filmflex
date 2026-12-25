import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing } from 'react-native';

/**
 * Drives native-driver fade and slide-up transitions for full-screen modals,
 * keeping the modal mounted until the exit animation completes.
 */
export function useModalTransition(visible: boolean, initialOffset = 28) {
  const [rendered, setRendered] = useState(visible);
  const opacity = useRef(new Animated.Value(visible ? 1 : 0)).current;
  const translateY = useRef(new Animated.Value(visible ? 0 : initialOffset)).current;
  const closingRef = useRef(false);

  const animateClose = useCallback(
    (onDone?: () => void) => {
      if (closingRef.current) return;
      closingRef.current = true;
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 0,
          duration: 180,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: initialOffset,
          duration: 190,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        closingRef.current = false;
        if (!finished) return;
        setRendered(false);
        onDone?.();
      });
    },
    [initialOffset, opacity, translateY]
  );

  useEffect(() => {
    if (visible) {
      closingRef.current = false;
      setRendered(true);
      opacity.setValue(0);
      translateY.setValue(initialOffset);
      requestAnimationFrame(() => {
        Animated.parallel([
          Animated.timing(opacity, {
            toValue: 1,
            duration: 240,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.spring(translateY, {
            toValue: 0,
            damping: 26,
            stiffness: 290,
            mass: 0.8,
            useNativeDriver: true,
          }),
        ]).start();
      });
    } else if (rendered && !closingRef.current) {
      animateClose();
    }
  }, [visible, rendered, initialOffset, opacity, translateY, animateClose]);

  return { rendered, opacity, translateY, animateClose };
}
