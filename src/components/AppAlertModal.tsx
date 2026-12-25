import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { SpringPressable } from '@/components/SpringPressable';
import { triggerHaptic } from '@/lib/haptics';

/**
 * Editable Standard Android Material 3 Dark Dialog Theme tokens.
 * Adjust any color or radius below and push an OTA update to restyle all dialogs.
 */
export const ANDROID_DIALOG_THEME = {
  scrim: 'rgba(0, 0, 0, 0.58)',
  containerBg: '#282A30', // Material 3 Dark Surface Container High
  containerBorder: 'rgba(255, 255, 255, 0.07)',
  titleColor: '#E6E1E5',
  messageColor: '#C4C7C5',
  cancelColor: '#C4C7C5',
  primaryBg: 'rgba(168, 199, 250, 0.16)', // Material 3 Primary Container tint
  primaryColor: '#A8C7FA',
  destructiveBg: 'rgba(242, 184, 181, 0.15)', // Material 3 Dark Error tint
  destructiveColor: '#F2B8B5',
  borderRadius: 28,
} as const;

export interface AppAlertButton {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
}

interface AppAlertRequest {
  id: number;
  title: string;
  message?: string;
  buttons: AppAlertButton[];
}

type AlertListener = (req: AppAlertRequest | null) => void;

let nextAlertId = 1;
let activeAlert: AppAlertRequest | null = null;
const alertListeners = new Set<AlertListener>();

function notifyListeners(next: AppAlertRequest | null) {
  activeAlert = next;
  alertListeners.forEach((listener) => listener(activeAlert));
}

/**
 * Imperative Android Material 3 themed alert API matching Alert.alert().
 */
export const AppAlert = {
  alert(title: string, message?: string, buttons?: AppAlertButton[]) {
    const normalizedButtons: AppAlertButton[] =
      buttons && buttons.length > 0 ? buttons : [{ text: 'OK', style: 'default' }];

    notifyListeners({
      id: nextAlertId++,
      title,
      message,
      buttons: normalizedButtons,
    });
  },
  dismiss() {
    notifyListeners(null);
  },
};

export function AppAlertModal() {
  const [request, setRequest] = useState<AppAlertRequest | null>(activeAlert);
  const [rendered, setRendered] = useState(Boolean(activeAlert));

  const backdropOpacity = useSharedValue(0);
  const cardScale = useSharedValue(0.92);
  const cardOpacity = useSharedValue(0);

  useEffect(() => {
    const listener: AlertListener = (next) => {
      setRequest(next);
    };
    alertListeners.add(listener);
    return () => {
      alertListeners.delete(listener);
    };
  }, []);

  useEffect(() => {
    if (request) {
      setRendered(true);
      backdropOpacity.value = 0;
      cardScale.value = 0.92;
      cardOpacity.value = 0;

      backdropOpacity.value = withTiming(1, {
        duration: 160,
        easing: Easing.out(Easing.cubic),
      });
      cardOpacity.value = withTiming(1, {
        duration: 160,
        easing: Easing.out(Easing.cubic),
      });
      cardScale.value = withSpring(1, {
        damping: 20,
        stiffness: 320,
        mass: 0.72,
      });
      return;
    }

    if (rendered) {
      backdropOpacity.value = withTiming(0, { duration: 140 });
      cardOpacity.value = withTiming(0, { duration: 130 });
      cardScale.value = withTiming(0.94, { duration: 140 });
      const timer = setTimeout(() => {
        setRendered(false);
      }, 145);
      return () => clearTimeout(timer);
    }
  }, [backdropOpacity, cardOpacity, cardScale, rendered, request]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  const dialogStyle = useAnimatedStyle(() => ({
    opacity: cardOpacity.value,
    transform: [{ scale: cardScale.value }],
  }));

  if (!rendered || !request) return null;

  const handleAction = (btn?: AppAlertButton) => {
    triggerHaptic(btn?.style === 'destructive' ? 'confirm' : 'tap');
    const cb = btn?.onPress;
    AppAlert.dismiss();
    if (cb) {
      setTimeout(cb, 20);
    }
  };

  const handleBackdropOrBack = () => {
    const cancelBtn = request.buttons.find((b) => b.style === 'cancel');
    if (cancelBtn) {
      handleAction(cancelBtn);
    } else if (request.buttons.length === 1) {
      handleAction(request.buttons[0]);
    } else {
      AppAlert.dismiss();
    }
  };

  return (
    <Modal
      visible={rendered}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={handleBackdropOrBack}
    >
      <Animated.View style={[styles.overlay, backdropStyle]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={handleBackdropOrBack}
        />

        <Animated.View
          style={[
            styles.dialogCard,
            {
              backgroundColor: ANDROID_DIALOG_THEME.containerBg,
              borderColor: ANDROID_DIALOG_THEME.containerBorder,
              borderRadius: ANDROID_DIALOG_THEME.borderRadius,
            },
            dialogStyle,
          ]}
        >
          <Text
            selectable={false}
            style={[styles.title, { color: ANDROID_DIALOG_THEME.titleColor }]}
          >
            {request.title}
          </Text>

          {request.message ? (
            <Text
              selectable={false}
              style={[
                styles.message,
                { color: ANDROID_DIALOG_THEME.messageColor },
              ]}
            >
              {request.message}
            </Text>
          ) : null}

          <View style={styles.actionsRow}>
            {request.buttons.map((btn, idx) => {
              const isCancel = btn.style === 'cancel';
              const isDestructive = btn.style === 'destructive';
              return (
                <SpringPressable
                  key={`${btn.text}-${idx}`}
                  onPress={() => handleAction(btn)}
                  pressScale={0.94}
                  style={[
                    styles.actionBtn,
                    !isCancel &&
                      (isDestructive
                        ? { backgroundColor: ANDROID_DIALOG_THEME.destructiveBg }
                        : { backgroundColor: ANDROID_DIALOG_THEME.primaryBg }),
                  ]}
                >
                  <Text
                    selectable={false}
                    style={[
                      styles.actionText,
                      {
                        color: isCancel
                          ? ANDROID_DIALOG_THEME.cancelColor
                          : isDestructive
                          ? ANDROID_DIALOG_THEME.destructiveColor
                          : ANDROID_DIALOG_THEME.primaryColor,
                      },
                    ]}
                  >
                    {btn.text}
                  </Text>
                </SpringPressable>
              );
            })}
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: ANDROID_DIALOG_THEME.scrim,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  dialogCard: {
    width: '100%',
    maxWidth: 332,
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 20,
    borderWidth: 1,
    elevation: 18,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.48,
    shadowRadius: 20,
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
    lineHeight: 27,
    letterSpacing: 0.1,
  },
  message: {
    marginTop: 10,
    fontSize: 14.5,
    lineHeight: 21,
    fontWeight: '400',
  },
  actionsRow: {
    marginTop: 22,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 8,
  },
  actionBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    minHeight: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionText: {
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: 0.15,
  },
});
