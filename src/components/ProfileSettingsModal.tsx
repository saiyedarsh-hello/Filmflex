import * as Updates from 'expo-updates';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Modal,
  PanResponder,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppAlert } from '@/components/AppAlertModal';
import { GoldButton } from '@/components/GoldButton';
import { AppIcon, CloseIcon } from '@/components/Icons';
import { Palette } from '@/constants/theme';
import { triggerHaptic } from '@/lib/haptics';
import {
  getSoundEnabled,
  hydrateSoundPreference,
  setSoundEnabled,
} from '@/lib/sound';

interface ProfileSettingsModalProps {
  visible: boolean;
  email?: string | null;
  isPublic: boolean;
  pendingRequestsCount: number;
  onClose: () => void;
  onEditProfile: () => void;
  onEditShowcase: () => void;
  onOpenFriends: () => void;
  onSignOut: () => void;
}

export function ProfileSettingsModal({
  visible,
  email,
  isPublic,
  pendingRequestsCount,
  onClose,
  onEditProfile,
  onEditShowcase,
  onOpenFriends,
  onSignOut,
}: ProfileSettingsModalProps) {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const screenHeight = Math.max(windowHeight, 620);

  // Snap offsets relative to top=0 of full-height sheet:
  // FULL_Y = 0 (fullscreen to top), MID_Y = ~35% from top, CLOSED_Y = off bottom.
  const midY = Math.round(screenHeight * 0.35);
  const closedY = screenHeight;

  const [rendered, setRendered] = useState(visible);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [actionSoundsOn, setActionSoundsOn] = useState(getSoundEnabled);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const { isUpdatePending } = Updates.useUpdates();

  const handleUpdatePress = async () => {
    triggerHaptic('tick');
    if (__DEV__ || !Updates.isEnabled) {
      AppAlert.alert('App Updates', 'OTA updates are enabled in release/preview builds.');
      return;
    }

    if (isUpdatePending) {
      Updates.reloadAsync().catch(() => {});
      return;
    }

    setCheckingUpdate(true);
    try {
      const check = await Updates.checkForUpdateAsync();
      if (!check.isAvailable) {
        AppAlert.alert('Up to Date', 'You are running the latest version of FilmFlex.');
        return;
      }
      await Updates.fetchUpdateAsync();
      AppAlert.alert(
        'Update Ready',
        'A new FilmFlex update has been downloaded. Restart to apply it now.',
        [
          { text: 'Later', style: 'cancel' },
          {
            text: 'Restart Now',
            onPress: () => {
              Updates.reloadAsync().catch(() => {});
            },
          },
        ]
      );
    } catch {
      AppAlert.alert('Update Check Failed', 'Could not reach Expo Updates. Check your connection.');
    } finally {
      setCheckingUpdate(false);
    }
  };

  useEffect(() => {
    if (!visible) return;
    hydrateSoundPreference()
      .then(setActionSoundsOn)
      .catch(() => {});
  }, [visible]);

  const handleToggleSounds = (nextVal: boolean) => {
    triggerHaptic('tick');
    setActionSoundsOn(nextVal);
    void setSoundEnabled(nextVal);
  };

  const translateY = useRef(new Animated.Value(closedY)).current;
  const currentYRef = useRef(closedY);
  const dragStartYRef = useRef(midY);
  const closingRef = useRef(false);
  const midYRef = useRef(midY);
  const closedYRef = useRef(closedY);
  const topThresholdRef = useRef(Math.max(insets.top, 24) + 36);

  midYRef.current = midY;
  closedYRef.current = closedY;
  topThresholdRef.current = Math.max(insets.top, 24) + 36;

  useEffect(() => {
    const id = translateY.addListener(({ value }) => {
      currentYRef.current = value;
      const shouldBeFull = value <= topThresholdRef.current;
      setIsFullScreen((prev) => (prev !== shouldBeFull ? shouldBeFull : prev));
    });
    return () => {
      translateY.removeListener(id);
    };
  }, [translateY]);

  const snapTo = useCallback(
    (targetY: number) => {
      Animated.spring(translateY, {
        toValue: targetY,
        damping: 26,
        stiffness: 280,
        mass: 0.85,
        useNativeDriver: true,
      }).start();
    },
    [translateY]
  );

  const animateClose = useCallback(
    (after?: () => void) => {
      if (closingRef.current) return;
      closingRef.current = true;
      Animated.timing(translateY, {
        toValue: closedYRef.current,
        duration: 210,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        closingRef.current = false;
        if (!finished) return;
        setRendered(false);
        setIsFullScreen(false);
        after?.();
      });
    },
    [translateY]
  );

  useEffect(() => {
    if (visible) {
      closingRef.current = false;
      setRendered(true);
      setIsFullScreen(false);
      translateY.setValue(closedYRef.current);
      requestAnimationFrame(() => {
        snapTo(midYRef.current);
      });
    } else if (rendered && !closingRef.current) {
      animateClose();
    }
  }, [visible, rendered, translateY, snapTo, animateClose]);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_evt, gs) =>
          Math.abs(gs.dy) > 6 && Math.abs(gs.dy) > Math.abs(gs.dx) * 1.1,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          translateY.stopAnimation((val) => {
            currentYRef.current = val;
            dragStartYRef.current = val;
          });
        },
        onPanResponderMove: (_evt, gs) => {
          const next = Math.max(
            0,
            Math.min(closedYRef.current, dragStartYRef.current + gs.dy)
          );
          translateY.setValue(next);
        },
        onPanResponderRelease: (_evt, gs) => {
          const current = currentYRef.current;
          const mid = midYRef.current;
          const closed = closedYRef.current;

          if (gs.vy < -0.55) {
            snapTo(current > mid + 28 ? mid : 0);
            return;
          }
          if (gs.vy > 0.55) {
            if (current < mid - 28) {
              snapTo(mid);
            } else {
              animateClose(() => onCloseRef.current());
            }
            return;
          }

          if (current < mid * 0.52) {
            snapTo(0);
          } else if (current < mid + (closed - mid) * 0.34) {
            snapTo(mid);
          } else {
            animateClose(() => onCloseRef.current());
          }
        },
        onPanResponderTerminate: () => {
          const current = currentYRef.current;
          const mid = midYRef.current;
          snapTo(current < mid * 0.52 ? 0 : mid);
        },
      }),
    [translateY, snapTo, animateClose]
  );

  const backdropOpacity = useMemo(
    () =>
      translateY.interpolate({
        inputRange: [0, midY, closedY],
        outputRange: [0.96, 0.82, 0],
        extrapolate: 'clamp',
      }),
    [translateY, midY, closedY]
  );

  const handleClosePress = useCallback(() => {
    animateClose(onClose);
  }, [animateClose, onClose]);

  const handleAction = useCallback(
    (action: () => void) => {
      animateClose(() => {
        onClose();
        action();
      });
    },
    [animateClose, onClose]
  );

  if (!rendered) return null;

  return (
    <Modal
      visible={rendered}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={handleClosePress}
    >
      <View style={styles.root}>
        <Animated.View style={[styles.backdrop, { opacity: backdropOpacity }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={handleClosePress} />
        </Animated.View>

        <Animated.View
          {...panResponder.panHandlers}
          style={[
            styles.sheet,
            {
              height: screenHeight,
              paddingTop: isFullScreen ? Math.max(insets.top, 14) + 6 : 10,
              paddingBottom: Math.max(insets.bottom, 16) + 12,
              borderTopLeftRadius: isFullScreen ? 0 : 26,
              borderTopRightRadius: isFullScreen ? 0 : 26,
              transform: [{ translateY }],
            },
          ]}
        >
          <Pressable
            onPress={() => snapTo(isFullScreen ? midY : 0)}
            hitSlop={10}
            style={styles.dragZone}
          >
            <View style={styles.dragHandle} />
          </Pressable>

          <View style={styles.header}>
            <View>
              <Text selectable={false} style={styles.title}>
                Settings
              </Text>
              {email ? (
                <Text selectable={false} style={styles.emailText}>
                  {email}
                </Text>
              ) : null}
            </View>
            <Pressable
              onPress={handleClosePress}
              hitSlop={10}
              style={styles.closeBtn}
            >
              <CloseIcon size={18} color={Palette.textSecondary} />
            </Pressable>
          </View>

          <View style={styles.menuList}>
            <Pressable
              onPress={() => handleAction(onEditProfile)}
              style={({ pressed }) => [
                styles.menuItem,
                pressed && styles.menuItemPressed,
              ]}
            >
              <View style={styles.menuIconWrap}>
                <AppIcon name="person" size={18} color={Palette.goldLight} />
              </View>
              <View style={styles.menuTextCol}>
                <Text selectable={false} style={styles.menuTitle}>
                  Edit Profile & Preferences
                </Text>
                <Text selectable={false} style={styles.menuSub}>
                  Name, bio, favorite genres, privacy ({isPublic ? 'Public' : 'Private'})
                </Text>
              </View>
              <AppIcon name="chevron_right" size={16} color={Palette.textMuted} />
            </Pressable>

            <Pressable
              onPress={() => handleAction(onEditShowcase)}
              style={({ pressed }) => [
                styles.menuItem,
                pressed && styles.menuItemPressed,
              ]}
            >
              <View style={styles.menuIconWrap}>
                <AppIcon name="star" size={18} color={Palette.goldLight} />
              </View>
              <View style={styles.menuTextCol}>
                <Text selectable={false} style={styles.menuTitle}>
                  Your Showcase
                </Text>
                <Text selectable={false} style={styles.menuSub}>
                  Curate 5 favorite films for your profile
                </Text>
              </View>
              <AppIcon name="chevron_right" size={16} color={Palette.textMuted} />
            </Pressable>

            <Pressable
              onPress={() => handleAction(onOpenFriends)}
              style={({ pressed }) => [
                styles.menuItem,
                pressed && styles.menuItemPressed,
              ]}
            >
              <View style={styles.menuIconWrap}>
                <AppIcon name="people" size={18} color={Palette.goldLight} />
              </View>
              <View style={styles.menuTextCol}>
                <Text selectable={false} style={styles.menuTitle}>
                  Friends & Follow Requests
                </Text>
                <Text selectable={false} style={styles.menuSub}>
                  {pendingRequestsCount > 0
                    ? `${pendingRequestsCount} pending request${pendingRequestsCount > 1 ? 's' : ''}`
                    : 'View your friends & add by @username'}
                </Text>
              </View>
              {pendingRequestsCount > 0 ? (
                <View style={styles.badge}>
                  <Text selectable={false} style={styles.badgeText}>
                    {pendingRequestsCount}
                  </Text>
                </View>
              ) : null}
              <AppIcon name="chevron_right" size={16} color={Palette.textMuted} />
            </Pressable>

            <Pressable
              onPress={() => handleToggleSounds(!actionSoundsOn)}
              style={({ pressed }) => [
                styles.menuItem,
                pressed && styles.menuItemPressed,
              ]}
            >
              <View style={styles.menuIconWrap}>
                <AppIcon name="play" size={18} color={Palette.goldLight} />
              </View>
              <View style={styles.menuTextCol}>
                <Text selectable={false} style={styles.menuTitle}>
                  Action Sounds
                </Text>
                <Text selectable={false} style={styles.menuSub}>
                  {actionSoundsOn
                    ? 'Chime on ratings, logs, watchlist & picks'
                    : 'Muted for silent browsing'}
                </Text>
              </View>
              <Switch
                value={actionSoundsOn}
                onValueChange={handleToggleSounds}
                trackColor={{
                  false: '#1E2330',
                  true: 'rgba(240, 214, 163, 0.45)',
                }}
                thumbColor={actionSoundsOn ? Palette.goldLight : '#6E788C'}
              />
            </Pressable>

            <Pressable
              onPress={() => void handleUpdatePress()}
              disabled={checkingUpdate}
              style={({ pressed }) => [
                styles.menuItem,
                pressed && styles.menuItemPressed,
              ]}
            >
              <View style={styles.menuIconWrap}>
                {checkingUpdate ? (
                  <ActivityIndicator size="small" color={Palette.goldLight} />
                ) : (
                  <AppIcon name="repeat" size={18} color={Palette.goldLight} />
                )}
              </View>
              <View style={styles.menuTextCol}>
                <Text selectable={false} style={styles.menuTitle}>
                  App Updates
                </Text>
                <Text selectable={false} style={styles.menuSub}>
                  {isUpdatePending
                    ? 'Update downloaded — tap to restart & apply'
                    : checkingUpdate
                    ? 'Checking for updates...'
                    : 'Check for or apply pending updates'}
                </Text>
              </View>
              {isUpdatePending ? (
                <View style={styles.readyBadge}>
                  <Text selectable={false} style={styles.readyBadgeText}>
                    Ready
                  </Text>
                </View>
              ) : (
                <AppIcon name="chevron_right" size={16} color={Palette.textMuted} />
              )}
            </Pressable>
          </View>

          <View style={styles.footerWrap}>
            <GoldButton
              label="Sign Out"
              icon="logout"
              variant="danger"
              onPress={() => handleAction(onSignOut)}
              style={styles.signOutBtn}
            />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(5, 6, 10, 1)',
  },
  sheet: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: Palette.card,
    borderTopWidth: 1,
    borderColor: Palette.border,
    paddingHorizontal: 18,
  },
  dragZone: {
    alignItems: 'center',
    paddingVertical: 6,
    marginBottom: 6,
  },
  dragHandle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: Palette.borderStrong,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  title: {
    color: Palette.textPrimary,
    fontSize: 20,
    fontWeight: '800',
  },
  emailText: {
    color: Palette.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Palette.cardElevated,
    borderWidth: 1,
    borderColor: Palette.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuList: {
    gap: 10,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 13,
    borderRadius: 16,
    backgroundColor: Palette.cardElevated,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  menuItemPressed: {
    opacity: 0.85,
  },
  menuIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(240, 214, 163, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(240, 214, 163, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTextCol: {
    flex: 1,
    gap: 2,
  },
  menuTitle: {
    color: Palette.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  menuSub: {
    color: Palette.textSecondary,
    fontSize: 12,
  },
  badge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    backgroundColor: Palette.coral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  readyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(126, 191, 157, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(126, 191, 157, 0.45)',
  },
  readyBadgeText: {
    color: Palette.sage,
    fontSize: 11,
    fontWeight: '800',
  },
  footerWrap: {
    marginTop: 18,
  },
  signOutBtn: {
    width: '100%',
  },
});
