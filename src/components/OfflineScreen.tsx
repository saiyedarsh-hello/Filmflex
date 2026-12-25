import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GoldButton } from '@/components/GoldButton';
import { ProjectorIcon } from '@/components/ProjectorIcon';
import { Fonts, GalleryPalette, Palette } from '@/constants/theme';
import { useNetworkStatus } from '@/lib/network';

const DISSOLVE_DURATION_MS = 2700;
const RECONNECT_FADE_MS = 260;

const PLUME_COUNT = 16;
const ASH_COUNT = 112;

const ASH_PALETTE = [
  'rgba(225, 228, 236, 0.72)', // pale silver ash
  'rgba(164, 171, 186, 0.64)', // mid slate ash
  'rgba(110, 118, 134, 0.68)', // dark charcoal flake
  'rgba(244, 198, 136, 0.88)', // warm amber ember
  'rgba(255, 224, 172, 0.92)', // bright champagne spark
];

function seededNoise(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

interface SmokePlumeSpec {
  key: string;
  cx: number;
  cy: number;
  size: number;
  start: number;
  span: number;
  driftX: number;
  driftY: number;
  maxOpacity: number;
}

interface AshParticleSpec {
  key: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  isEmber: boolean;
  start: number;
  span: number;
  driftX: number;
  driftY: number;
  curlAmp: number;
  curlFreq: number;
  phase: number;
  baseRotate: number;
  spinDelta: number;
  peakOpacity: number;
}

/**
 * Large feathered concentric smoke puffs moving along the diagonal dissolve edge
 * so the advancing darkness undulates organically instead of looking straight or boxy.
 */
const SmokePlume = memo(function SmokePlume({
  spec,
  progress,
}: {
  spec: SmokePlumeSpec;
  progress: SharedValue<number>;
}) {
  const animStyle = useAnimatedStyle(() => {
    const raw = (progress.value - spec.start) / spec.span;
    if (raw <= 0 || raw >= 1) {
      return {
        opacity: 0,
        transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 0.65 }],
      };
    }

    const opacity =
      raw < 0.25
        ? (raw / 0.25) * spec.maxOpacity
        : raw < 0.65
        ? spec.maxOpacity
        : Math.max(0, ((1 - raw) / 0.35) * spec.maxOpacity);

    const scale = 0.68 + raw * 0.72;
    const tx = raw * spec.driftX;
    const ty = raw * spec.driftY;

    return {
      opacity,
      transform: [{ translateX: tx }, { translateY: ty }, { scale }],
    };
  });

  const outerHalf = spec.size * 0.5;
  const midSize = spec.size * 0.72;
  const innerSize = spec.size * 0.44;

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.plumeOuter,
        {
          left: spec.cx - outerHalf,
          top: spec.cy - outerHalf,
          width: spec.size,
          height: spec.size,
          borderRadius: outerHalf,
        },
        animStyle,
      ]}
    >
      <View
        style={[
          styles.plumeMid,
          {
            width: midSize,
            height: midSize,
            borderRadius: midSize * 0.5,
          },
        ]}
      >
        <View
          style={[
            styles.plumeInner,
            {
              width: innerSize,
              height: innerSize,
              borderRadius: innerSize * 0.5,
            },
          ]}
        />
      </View>
    </Animated.View>
  );
});

/**
 * Fine micro-ash speck, irregular flake, or cooling ember spark rising off the
 * diagonal wavefront with dual-harmonic wind curl and tumble rotation.
 */
const AshParticle = memo(function AshParticle({
  spec,
  progress,
}: {
  spec: AshParticleSpec;
  progress: SharedValue<number>;
}) {
  const animStyle = useAnimatedStyle(() => {
    const raw = (progress.value - spec.start) / spec.span;
    if (raw <= 0 || raw >= 1) {
      return {
        opacity: 0,
        transform: [
          { translateX: 0 },
          { translateY: 0 },
          { scale: 0.4 },
          { rotate: `${spec.baseRotate}deg` },
        ],
      };
    }

    // Fast ignition/peel-off right at the wave edge, long wispy fade in the updraft
    const opacity =
      raw < 0.12
        ? (raw / 0.12) * spec.peakOpacity
        : spec.isEmber
        ? Math.max(0, (1 - (raw - 0.12) / 0.88) ** 1.45 * spec.peakOpacity)
        : raw < 0.45
        ? spec.peakOpacity
        : Math.max(0, (1 - (raw - 0.45) / 0.55) * spec.peakOpacity);

    const scale =
      raw < 0.18
        ? 0.5 + (raw / 0.18) * 0.6
        : Math.max(0.15, 1.1 - ((raw - 0.18) / 0.82) * 0.88);

    // Updraft wind curve (accelerates upward and drifts right with organic turbulence)
    const curl =
      Math.sin(raw * spec.curlFreq + spec.phase) * spec.curlAmp +
      Math.cos(raw * spec.curlFreq * 1.7 + spec.phase * 1.3) * (spec.curlAmp * 0.42);

    const liftCurve = raw * 0.45 + raw * raw * 0.55;
    const tx = raw * spec.driftX + curl;
    const ty = -liftCurve * spec.driftY + Math.sin(raw * 4.2 + spec.phase) * 6;
    const deg = spec.baseRotate + raw * spec.spinDelta;

    return {
      opacity,
      transform: [
        { translateX: tx },
        { translateY: ty },
        { scale },
        { rotate: `${deg}deg` },
      ],
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.ashBase,
        {
          left: spec.x,
          top: spec.y,
          width: spec.width,
          height: spec.height,
          borderRadius: spec.isEmber ? spec.width * 0.5 : spec.height * 0.4,
          backgroundColor: spec.color,
        },
        animStyle,
      ]}
    />
  );
});

/**
 * Full-screen offline state featuring a seamless diagonal obsidian dissolve wave,
 * billowing organic smoke plumes, and fine rising ash & ember sparks that settle
 * cleanly into "Cut! No Signal".
 */
export function OfflineScreen() {
  const insets = useSafeAreaInsets();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const { isOffline, isChecking, retry } = useNetworkStatus();

  const [rendered, setRendered] = useState(isOffline);
  const [settled, setSettled] = useState(isOffline);
  const renderedRef = useRef(isOffline);

  const progress = useSharedValue(isOffline ? 1 : 0);
  const overlayOpacity = useSharedValue(isOffline ? 1 : 0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (isOffline) {
      if (!renderedRef.current) {
        renderedRef.current = true;
        setRendered(true);
        setSettled(false);
        overlayOpacity.value = 1;
        progress.value = 0;
        progress.value = withTiming(1, {
          duration: DISSOLVE_DURATION_MS,
          easing: Easing.bezier(0.28, 0.08, 0.35, 1),
        });
        timerRef.current = setTimeout(() => {
          setSettled(true);
        }, DISSOLVE_DURATION_MS + 60);
      }
    } else if (renderedRef.current) {
      overlayOpacity.value = withTiming(0, {
        duration: RECONNECT_FADE_MS,
        easing: Easing.out(Easing.cubic),
      });
      timerRef.current = setTimeout(() => {
        renderedRef.current = false;
        setRendered(false);
        setSettled(false);
      }, RECONNECT_FADE_MS + 20);
    }

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isOffline, overlayOpacity, progress]);

  const { diag, curtainWidth, curtainHeight } = useMemo(() => {
    const d = Math.ceil(Math.hypot(screenWidth, screenHeight));
    return {
      diag: d,
      curtainWidth: Math.ceil(d * 4.2),
      curtainHeight: Math.ceil(d * 1.5),
    };
  }, [screenWidth, screenHeight]);

  const { plumes, particles } = useMemo(() => {
    const plumeList: SmokePlumeSpec[] = [];
    for (let i = 0; i < PLUME_COUNT; i += 1) {
      const rx = seededNoise(i * 13 + 5);
      const ry = seededNoise(i * 29 + 11);
      // Matches diagonal curtain path from top-right (0) to bottom-left (1)
      const wavePos = (1 - rx) * 0.6 + ry * 0.4;
      const start = Math.max(0.02, wavePos * 0.62 - 0.04);

      plumeList.push({
        key: `plume-${i}`,
        cx: rx * screenWidth,
        cy: ry * screenHeight,
        size: 150 + seededNoise(i * 37 + 3) * 140,
        start,
        span: 0.38 + seededNoise(i * 41 + 9) * 0.14,
        driftX: 28 + seededNoise(i * 43 + 17) * 52,
        driftY: -(26 + seededNoise(i * 53 + 19) * 58),
        maxOpacity: 0.42 + seededNoise(i * 59 + 23) * 0.28,
      });
    }

    const particleList: AshParticleSpec[] = [];
    for (let i = 0; i < ASH_COUNT; i += 1) {
      const rx = seededNoise(i * 11 + 3);
      const ry = seededNoise(i * 19 + 7);
      const wavePos = (1 - rx) * 0.6 + ry * 0.4;
      const jitter = (seededNoise(i * 23 + 13) - 0.5) * 0.09;
      const start = Math.max(0.01, 0.04 + wavePos * 0.62 + jitter);

      const roll = seededNoise(i * 41 + 5);
      const isEmber = roll > 0.8;
      const isShred = !isEmber && roll > 0.38;

      // Micro-sized realistic ash (1.2px–3.4px), never coarse sand blocks
      const base = isEmber
        ? 1.6 + seededNoise(i * 29 + 1) * 1.1
        : 1.3 + seededNoise(i * 29 + 1) * 1.8;

      const color = isEmber
        ? ASH_PALETTE[roll > 0.91 ? 4 : 3]
        : ASH_PALETTE[Math.floor(seededNoise(i * 47 + 2) * 3)];

      particleList.push({
        key: `ash-${i}`,
        x: rx * screenWidth,
        y: ry * screenHeight,
        width: isShred ? base * 2.1 : base,
        height: isShred ? Math.max(1.2, base * 0.58) : base,
        color,
        isEmber,
        start,
        span: isEmber
          ? 0.24 + seededNoise(i * 61 + 8) * 0.14
          : 0.34 + seededNoise(i * 61 + 8) * 0.18,
        driftX: 54 + seededNoise(i * 67 + 12) * 130,
        driftY: 75 + seededNoise(i * 71 + 14) * 165,
        curlAmp: 8 + seededNoise(i * 73 + 16) * 20,
        curlFreq: 5.5 + seededNoise(i * 83 + 21) * 4.5,
        phase: seededNoise(i * 79 + 18) * 6.283,
        baseRotate: Math.round((seededNoise(i * 53 + 4) - 0.5) * 90),
        spinDelta: Math.round((seededNoise(i * 89 + 6) - 0.5) * 160),
        peakOpacity: isEmber ? 0.94 : 0.35 + seededNoise(i * 97 + 2) * 0.52,
      });
    }

    return { plumes: plumeList, particles: particleList };
  }, [screenWidth, screenHeight]);

  const overlayRootStyle = useAnimatedStyle(() => ({
    opacity: overlayOpacity.value,
  }));

  // Continuous smooth diagonal curtain sweeping from top-right down to bottom-left
  const curtainStyle = useAnimatedStyle(() => {
    const startShift = diag * 2.25;
    const endShift = diag * 0.2;
    const tx = interpolate(
      progress.value,
      [0, 0.86],
      [startShift, endShift],
      Extrapolation.CLAMP
    );
    return {
      transform: [{ rotate: '-34deg' }, { translateX: tx }],
    };
  });

  // Gentle atmospheric darkening ahead of the wave so bright UI dims naturally
  const preHazeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      progress.value,
      [0, 0.45, 0.88],
      [0, 0.24, 0.85],
      Extrapolation.CLAMP
    ),
  }));

  const canvasVeilStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      progress.value,
      [0.74, 0.94],
      [0, 1],
      Extrapolation.CLAMP
    ),
  }));

  const heroRevealStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      progress.value,
      [0.66, 0.97],
      [0, 1],
      Extrapolation.CLAMP
    ),
    transform: [
      {
        translateY: interpolate(
          progress.value,
          [0.66, 0.98],
          [18, 0],
          Extrapolation.CLAMP
        ),
      },
      {
        scale: interpolate(
          progress.value,
          [0.66, 0.98],
          [0.95, 1],
          Extrapolation.CLAMP
        ),
      },
    ],
  }));

  if (!rendered) return null;

  return (
    <Animated.View
      pointerEvents="auto"
      style={[
        styles.overlay,
        settled && styles.overlaySettled,
        overlayRootStyle,
      ]}
    >
      {/* Layer 1: Atmospheric haze + seamless diagonal gradient dissolve curtain */}
      {!settled ? (
        <View pointerEvents="none" style={styles.clippedStage}>
          <Animated.View style={[styles.preHaze, preHazeStyle]} />

          <Animated.View
            style={[
              styles.diagonalCurtain,
              {
                left: (screenWidth - curtainWidth) * 0.5,
                top: (screenHeight - curtainHeight) * 0.5,
                width: curtainWidth,
                height: curtainHeight,
              },
              curtainStyle,
            ]}
          />

          {/* Layer 2: Soft organic smoke plumes breaking up the moving edge */}
          {plumes.map((spec) => (
            <SmokePlume key={spec.key} spec={spec} progress={progress} />
          ))}
        </View>
      ) : null}

      {/* Full obsidian seal once wave finishes */}
      <Animated.View
        pointerEvents="none"
        style={[styles.solidCanvasVeil, canvasVeilStyle]}
      />

      {/* Layer 3: Fine drifting ash specks & cooling ember sparks */}
      {!settled ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {particles.map((spec) => (
            <AshParticle key={spec.key} spec={spec} progress={progress} />
          ))}
        </View>
      ) : null}

      {/* Layer 4: "Cut! No Signal" emerging cleanly from the stillness */}
      <Animated.View
        style={[
          styles.centerContent,
          heroRevealStyle,
          {
            paddingTop: insets.top,
            paddingBottom: Math.max(insets.bottom, 24),
          },
        ]}
      >
        <View pointerEvents="none" style={styles.ambientGlow} />

        <ProjectorIcon />

        <View style={styles.textBlock}>
          <Text selectable={false} style={styles.headline}>
            Cut! No Signal
          </Text>
          <Text selectable={false} style={styles.copy}>
            The projector lost its connection — check your Wi-Fi or mobile data to roll again.
          </Text>
        </View>

        <GoldButton
          label={isChecking ? 'Reconnecting...' : 'Try Again'}
          icon="repeat"
          disabled={isChecking}
          onPress={() => {
            void retry();
          }}
          style={styles.retryBtn}
        />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 999,
  },
  overlaySettled: {
    backgroundColor: Palette.canvas,
  },
  clippedStage: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
  },
  preHaze: {
    ...StyleSheet.absoluteFill,
    backgroundColor: Palette.canvas,
  },
  diagonalCurtain: {
    position: 'absolute',
    experimental_backgroundImage:
      'linear-gradient(270deg, rgba(7, 8, 11, 1) 0%, rgba(7, 8, 11, 0.99) 68%, rgba(13, 16, 23, 0.78) 76%, rgba(22, 26, 36, 0.24) 83%, rgba(7, 8, 11, 0) 90%)',
  },
  plumeOuter: {
    position: 'absolute',
    backgroundColor: 'rgba(13, 16, 23, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  plumeMid: {
    backgroundColor: 'rgba(9, 11, 16, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  plumeInner: {
    backgroundColor: 'rgba(7, 8, 11, 0.42)',
  },
  solidCanvasVeil: {
    ...StyleSheet.absoluteFill,
    backgroundColor: Palette.canvas,
  },
  ashBase: {
    position: 'absolute',
  },
  ambientGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 220,
    experimental_backgroundImage:
      'linear-gradient(180deg, rgba(240, 214, 163, 0.08) 0%, rgba(7, 8, 11, 0) 100%)',
  },
  centerContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 18,
  },
  textBlock: {
    alignItems: 'center',
    gap: 6,
  },
  headline: {
    color: GalleryPalette.ivory,
    fontFamily: Fonts?.serif,
    fontSize: 25,
    fontWeight: '700',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  copy: {
    color: Palette.textSecondary,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 280,
  },
  retryBtn: {
    minWidth: 180,
    marginTop: 2,
  },
});
