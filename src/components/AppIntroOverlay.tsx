import { DancingScript_700Bold } from '@expo-google-fonts/dancing-script';
import { useFonts } from 'expo-font';
import React, { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Defs,
  Ellipse,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';

import { GalleryPalette, Palette } from '@/constants/theme';
import { useCinePulse } from '@/context/CinePulseContext';
import { triggerHaptic } from '@/lib/haptics';

const INTRO_MORPH_MS = 2150;
const MIN_F_LOAD_HOLD_MS = 650;
const MAX_WAIT_FOR_APP_MS = 4500;
const EXIT_DURATION_MS = 440;

function clamp01(v: number): number {
  'worklet';
  return Math.min(1, Math.max(0, v));
}

function segment(progress: number, start: number, end: number): number {
  'worklet';
  if (end <= start) return progress >= end ? 1 : 0;
  return clamp01((progress - start) / (end - start));
}

function easeOutCubic(t: number): number {
  'worklet';
  const inv = 1 - t;
  return 1 - inv * inv * inv;
}

function easeInOutCubic(t: number): number {
  'worklet';
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

/**
 * Cursive cinema launch intro + loader:
 * two crossing corner lights illuminate "FilmFlex" in bold cursive script, then
 * the wordmark shrinks down to just the cursive "F" which acts as the app loader
 * until Home is ready, before smoothly shrinking away into the app.
 */
export function AppIntroOverlay() {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const { isHydrated, isHomeReady } = useCinePulse();
  const [fontsLoaded, fontError] = useFonts({ DancingScript_700Bold });

  const [rendered, setRendered] = useState(true);
  const [morphDone, setMorphDone] = useState(false);
  const [minHoldDone, setMinHoldDone] = useState(false);
  const [timedOutWait, setTimedOutWait] = useState(false);
  const [isExiting, setIsExiting] = useState(false);

  const morph = useSharedValue(0);
  const loaderPulse = useSharedValue(0);
  const exitProgress = useSharedValue(0);
  const fCenterShift = useSharedValue(64);
  const sizesRef = useRef({ wordWidth: 0, fWidth: 0 });
  const exitStartedRef = useRef(false);

  const fontReady = fontsLoaded || Boolean(fontError);
  const scriptFontFamily = fontsLoaded
    ? 'DancingScript_700Bold'
    : Platform.select({ ios: 'Snell Roundhand', default: 'serif' });

  const updateCenterShift = () => {
    const { wordWidth, fWidth } = sizesRef.current;
    if (wordWidth > 0 && fWidth > 0) {
      fCenterShift.value = Math.max(0, (wordWidth - fWidth) * 0.5);
    }
  };

  // Start the morph sequence once the cursive font is ready
  useEffect(() => {
    if (!fontReady) return;

    morph.value = withTiming(1, {
      duration: INTRO_MORPH_MS,
      easing: Easing.linear,
    });

    const fLockTimer = setTimeout(() => {
      triggerHaptic('tick');
      setMorphDone(true);
      loaderPulse.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 720, easing: Easing.inOut(Easing.sin) }),
          withTiming(0, { duration: 720, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        false
      );
    }, INTRO_MORPH_MS);

    const holdTimer = setTimeout(() => {
      setMinHoldDone(true);
    }, INTRO_MORPH_MS + MIN_F_LOAD_HOLD_MS);

    const failsafeTimer = setTimeout(() => {
      setTimedOutWait(true);
    }, INTRO_MORPH_MS + MAX_WAIT_FOR_APP_MS);

    return () => {
      clearTimeout(fLockTimer);
      clearTimeout(holdTimer);
      clearTimeout(failsafeTimer);
    };
  }, [fontReady, loaderPulse, morph]);

  // Once F is holding and app feeds + user state are hydrated (or failsafe hits), exit smoothly
  useEffect(() => {
    if (!morphDone || !minHoldDone || exitStartedRef.current) return;
    if (!(isHydrated && isHomeReady) && !timedOutWait) return;

    exitStartedRef.current = true;
    setIsExiting(true);
    cancelAnimation(loaderPulse);
    loaderPulse.value = withTiming(0, { duration: 160 });

    exitProgress.value = withTiming(1, {
      duration: EXIT_DURATION_MS,
      easing: Easing.inOut(Easing.cubic),
    });

    const unmountTimer = setTimeout(() => {
      setRendered(false);
    }, EXIT_DURATION_MS + 40);

    return () => clearTimeout(unmountTimer);
  }, [
    exitProgress,
    isHomeReady,
    isHydrated,
    loaderPulse,
    minHoldDone,
    morphDone,
    timedOutWait,
  ]);

  const overlayStyle = useAnimatedStyle(() => ({
    opacity: 1 - exitProgress.value,
  }));

  const leftBeamStyle = useAnimatedStyle(() => {
    const inT = easeOutCubic(segment(morph.value, 0.0, 0.4));
    const sweepT = easeInOutCubic(segment(morph.value, 0.0, 1.0));
    const pulseShift = loaderPulse.value * 8;
    return {
      opacity: inT * (1 - exitProgress.value),
      transform: [{ translateX: -20 + sweepT * 26 + pulseShift }],
    };
  });

  const rightBeamStyle = useAnimatedStyle(() => {
    const inT = easeOutCubic(segment(morph.value, 0.06, 0.46));
    const sweepT = easeInOutCubic(segment(morph.value, 0.06, 1.0));
    const pulseShift = loaderPulse.value * 8;
    return {
      opacity: inT * (1 - exitProgress.value),
      transform: [{ translateX: 20 - sweepT * 26 - pulseShift }],
    };
  });

  const crossBloomStyle = useAnimatedStyle(() => {
    const inT = easeOutCubic(segment(morph.value, 0.14, 0.52));
    return {
      opacity: inT * (1 - exitProgress.value) * (0.85 + loaderPulse.value * 0.25),
      transform: [{ scale: 0.9 + inT * 0.1 + loaderPulse.value * 0.08 }],
    };
  });

  // Whole wordmark entrance
  const wordmarkWrapStyle = useAnimatedStyle(() => {
    const inT = easeOutCubic(segment(morph.value, 0.06, 0.42));
    return {
      opacity: inT,
      transform: [
        { translateY: (1 - inT) * 10 },
        { scale: 0.93 + inT * 0.07 },
      ],
    };
  });

  // Trailing letters "ilmFlex" shrink inward into the cursive "F"
  const tailCollapseStyle = useAnimatedStyle(() => {
    const collapseT = easeInOutCubic(segment(morph.value, 0.58, 0.92));
    return {
      opacity: 1 - collapseT,
      transform: [
        { translateX: -collapseT * 34 },
        { scale: 1 - collapseT * 0.36 },
      ],
    };
  });

  // Same cursive "F" glides to exact screen center, breathes gently while loading, then shrinks away
  const leadFStyle = useAnimatedStyle(() => {
    const slideT = easeInOutCubic(segment(morph.value, 0.58, 0.96));
    const pulseScale = 1 + loaderPulse.value * 0.08;
    const baseScale = (1 - slideT * 0.18) * pulseScale;
    const exitScale = 1 - exitProgress.value * 0.56;
    return {
      opacity: (1 - exitProgress.value) * (0.9 + (1 - loaderPulse.value) * 0.1),
      transform: [
        { translateX: slideT * fCenterShift.value },
        { scale: baseScale * exitScale },
      ],
    };
  });

  if (!rendered) return null;

  return (
    <Animated.View
      pointerEvents={isExiting ? 'none' : 'auto'}
      style={[styles.overlay, overlayStyle]}
    >
      {/* Left upper corner spotlight */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, leftBeamStyle]}>
        <Svg
          width={screenWidth}
          height={screenHeight}
          viewBox={`0 0 ${screenWidth} ${screenHeight}`}
        >
          <Defs>
            <LinearGradient id="leftSpotSoft" x1="0%" y1="0%" x2="72%" y2="76%">
              <Stop offset="0%" stopColor="#F5E5C6" stopOpacity="0.16" />
              <Stop offset="42%" stopColor="#F0D6A3" stopOpacity="0.075" />
              <Stop offset="100%" stopColor="#07080B" stopOpacity="0" />
            </LinearGradient>
            <LinearGradient id="leftSpotCore" x1="0%" y1="0%" x2="66%" y2="70%">
              <Stop offset="0%" stopColor="#FFF7E6" stopOpacity="0.26" />
              <Stop offset="36%" stopColor="#F0D6A3" stopOpacity="0.12" />
              <Stop offset="100%" stopColor="#07080B" stopOpacity="0" />
            </LinearGradient>
          </Defs>

          <Path
            d={`M -48 -48 L ${screenWidth * 0.34} -48 L ${screenWidth * 1.08} ${
              screenHeight * 0.78
            } L ${screenWidth * 0.08} ${screenHeight * 0.88} Z`}
            fill="url(#leftSpotSoft)"
          />
          <Path
            d={`M -36 -36 L ${screenWidth * 0.16} -36 L ${screenWidth * 0.88} ${
              screenHeight * 0.68
            } L ${screenWidth * 0.28} ${screenHeight * 0.76} Z`}
            fill="url(#leftSpotCore)"
          />
        </Svg>
      </Animated.View>

      {/* Right upper corner spotlight */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, rightBeamStyle]}>
        <Svg
          width={screenWidth}
          height={screenHeight}
          viewBox={`0 0 ${screenWidth} ${screenHeight}`}
        >
          <Defs>
            <LinearGradient id="rightSpotSoft" x1="100%" y1="0%" x2="28%" y2="76%">
              <Stop offset="0%" stopColor="#DAE6FF" stopOpacity="0.15" />
              <Stop offset="42%" stopColor="#9AB8F0" stopOpacity="0.07" />
              <Stop offset="100%" stopColor="#07080B" stopOpacity="0" />
            </LinearGradient>
            <LinearGradient id="rightSpotCore" x1="100%" y1="0%" x2="34%" y2="70%">
              <Stop offset="0%" stopColor="#F2F6FF" stopOpacity="0.24" />
              <Stop offset="36%" stopColor="#B8CEF7" stopOpacity="0.11" />
              <Stop offset="100%" stopColor="#07080B" stopOpacity="0" />
            </LinearGradient>
          </Defs>

          <Path
            d={`M ${screenWidth + 48} -48 L ${screenWidth * 0.66} -48 L ${-screenWidth * 0.08} ${
              screenHeight * 0.78
            } L ${screenWidth * 0.92} ${screenHeight * 0.88} Z`}
            fill="url(#rightSpotSoft)"
          />
          <Path
            d={`M ${screenWidth + 36} -36 L ${screenWidth * 0.84} -36 L ${screenWidth * 0.12} ${
              screenHeight * 0.68
            } L ${screenWidth * 0.72} ${screenHeight * 0.76} Z`}
            fill="url(#rightSpotCore)"
          />
        </Svg>
      </Animated.View>

      {/* Crossing light bloom behind center */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, crossBloomStyle]}>
        <Svg
          width={screenWidth}
          height={screenHeight}
          viewBox={`0 0 ${screenWidth} ${screenHeight}`}
        >
          <Defs>
            <RadialGradient id="centerCrossBloom" cx="50%" cy="50%" r="42%">
              <Stop offset="0%" stopColor="#F7E7C8" stopOpacity="0.22" />
              <Stop offset="36%" stopColor="#C8D4EE" stopOpacity="0.09" />
              <Stop offset="100%" stopColor="#07080B" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Ellipse
            cx={screenWidth * 0.5}
            cy={screenHeight * 0.5}
            rx={screenWidth * 0.54}
            ry={screenWidth * 0.48}
            fill="url(#centerCrossBloom)"
          />
        </Svg>
      </Animated.View>

      {/* Cursive "FilmFlex" whole -> shrinks to same cursive "F" loader -> opens app */}
      {fontReady ? (
        <View pointerEvents="none" style={styles.centerStage}>
          <Animated.View
            onLayout={(e) => {
              sizesRef.current.wordWidth = e.nativeEvent.layout.width;
              updateCenterShift();
            }}
            style={[styles.wordmarkRow, wordmarkWrapStyle]}
          >
            <Animated.Text
              selectable={false}
              onLayout={(e) => {
                sizesRef.current.fWidth = e.nativeEvent.layout.width;
                updateCenterShift();
              }}
              style={[styles.cursiveF, { fontFamily: scriptFontFamily }, leadFStyle]}
            >
              F
            </Animated.Text>
            <Animated.View style={[styles.tailRow, tailCollapseStyle]}>
              <Text
                selectable={false}
                style={[styles.cursiveIlm, { fontFamily: scriptFontFamily }]}
              >
                ilm
              </Text>
              <Text
                selectable={false}
                style={[styles.cursiveFlex, { fontFamily: scriptFontFamily }]}
              >
                Flex
              </Text>
            </Animated.View>
          </Animated.View>
        </View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 995,
    backgroundColor: Palette.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerStage: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 260,
    minHeight: 110,
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  cursiveF: {
    fontSize: 54,
    lineHeight: 72,
    paddingLeft: 8,
    paddingRight: 1,
    color: GalleryPalette.ivory,
    textShadowColor: 'rgba(240, 214, 163, 0.35)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 16,
  },
  tailRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  cursiveIlm: {
    fontSize: 54,
    lineHeight: 72,
    color: GalleryPalette.ivory,
    textShadowColor: 'rgba(245, 242, 235, 0.22)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  cursiveFlex: {
    fontSize: 54,
    lineHeight: 72,
    paddingRight: 10,
    color: Palette.goldLight,
    textShadowColor: 'rgba(240, 214, 163, 0.32)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 14,
  },
});
