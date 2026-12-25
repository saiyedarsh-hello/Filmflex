import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
} from 'react';
import {
  ActivityIndicator,
  Animated,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Reanimated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AuthPosterBackdrop,
  GALLERY_HERO_HEIGHT,
  MovingPosterGallery,
  useAuthShowcasePosters,
} from '@/components/AuthBackdropArtwork';
import { GoldButton } from '@/components/GoldButton';
import { AppIcon, CloseIcon } from '@/components/Icons';
import { Palette } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useModalTransition } from '@/hooks/useModalTransition';
import { triggerHaptic } from '@/lib/haptics';
import { playActionPring } from '@/lib/sound';
import {
  evaluatePasswordStrength,
  normalizeUsernameInput,
} from '@/lib/validation';

type FocusField =
  | 'displayName'
  | 'username'
  | 'email'
  | 'password'
  | 'confirmPassword'
  | 'otp'
  | null;

export function AuthModal() {
  const insets = useSafeAreaInsets();
  const {
    authModalVisible,
    authPromptReason,
    closeAuthModal,
    signInWithEmail,
    signUpWithEmail,
    verifyEmailOtp,
    resendEmailOtp,
    checkUsernameAvailable,
  } = useAuth();

  const { rendered, opacity, translateY, animateClose } = useModalTransition(
    authModalVisible,
    20
  );

  const posterUrls = useAuthShowcasePosters();

  const [mode, setMode] = useState<'signin' | 'signup' | 'verify'>('signin');
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [usernameState, setUsernameState] = useState<{
    status: 'idle' | 'checking' | 'available' | 'taken';
    message: string | null;
  }>({ status: 'idle', message: null });

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otpEmail, setOtpEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resending, setResending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<FocusField>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollYRef = useRef(0);
  const formOffsetY = useRef(0);
  const fieldOffsets = useRef<Record<string, number>>({});
  const [tabsWidth, setTabsWidth] = useState(0);

  const isGalleryExpanded = mode === 'signin' && keyboardHeight === 0;
  const pillTranslateX = useSharedValue(0);
  const sheetTranslateY = useSharedValue(GALLERY_HERO_HEIGHT);

  const strength = useMemo(() => evaluatePasswordStrength(password), [password]);
  const passwordsMatch =
    confirmPassword.length > 0 && password === confirmPassword;

  // Slide segmented indicator smoothly at 60fps
  useEffect(() => {
    if (tabsWidth <= 0) return;
    const singleTabWidth = (tabsWidth - 8) / 2;
    pillTranslateX.value = withTiming(mode === 'signin' ? 0 : singleTabWidth, {
      duration: 240,
      easing: Easing.out(Easing.cubic),
    });
  }, [mode, pillTranslateX, tabsWidth]);

  // Pure-GPU slide of the entire welcome + form stage (0 layout passes per frame)
  useEffect(() => {
    sheetTranslateY.value = withTiming(
      isGalleryExpanded ? GALLERY_HERO_HEIGHT : 0,
      {
        duration: 230,
        easing: Easing.out(Easing.cubic),
      }
    );
  }, [isGalleryExpanded, sheetTranslateY]);

  const slidingPillStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: pillTranslateX.value }],
  }));

  const formStageStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: sheetTranslateY.value }],
  }));

  // Track exact keyboard height reliably inside Android & iOS Modals
  useEffect(() => {
    const showEvent =
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent =
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const onShow = Keyboard.addListener(showEvent, (e) => {
      setKeyboardHeight(Math.max(e.endCoordinates?.height || 280, 220));
    });
    const onHide = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      onShow.remove();
      onHide.remove();
    };
  }, []);

  const scrollToFocused = useCallback((field: FocusField) => {
    if (!field) return;
    const relY = fieldOffsets.current[field];
    if (relY === undefined) return;
    const targetY = Math.max(0, formOffsetY.current + relY - 12);
    scrollViewRef.current?.scrollTo({ y: targetY, animated: true });
  }, []);

  useEffect(() => {
    if (keyboardHeight <= 0 || !focusedField) return;
    const timer = setTimeout(() => {
      scrollToFocused(focusedField);
    }, 90);
    return () => clearTimeout(timer);
  }, [focusedField, keyboardHeight, scrollToFocused]);

  useEffect(() => {
    if (!authModalVisible) {
      setErrorMsg(null);
      setInfoMsg(null);
      setSubmitting(false);
      setPassword('');
      setConfirmPassword('');
      setOtpCode('');
      setFocusedField(null);
      setKeyboardHeight(0);
      if (mode === 'verify') {
        setMode('signin');
      }
    }
  }, [authModalVisible, mode]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((prev) => Math.max(0, prev - 1)), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  // Instagram-style live debounced username availability check against database
  useEffect(() => {
    if (mode !== 'signup') return;
    if (!username) {
      setUsernameState({ status: 'idle', message: null });
      return;
    }

    if (username.length < 3) {
      setUsernameState({
        status: 'taken',
        message: 'Username must be at least 3 characters (a-z, 0-9, _).',
      });
      return;
    }

    let active = true;
    setUsernameState({ status: 'checking', message: 'Checking availability...' });

    const timer = setTimeout(async () => {
      const res = await checkUsernameAvailable(username);
      if (!active) return;
      if (res.valid && res.available) {
        setUsernameState({
          status: 'available',
          message: `@${username} is available`,
        });
      } else {
        setUsernameState({
          status: 'taken',
          message: res.reason || 'That username is already taken.',
        });
      }
    }, 320);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [checkUsernameAvailable, mode, username]);

  if (!rendered) return null;

  const handleClose = () => {
    Keyboard.dismiss();
    animateClose(closeAuthModal);
  };

  const switchMode = (nextMode: 'signin' | 'signup' | 'verify') => {
    if (nextMode === mode) return;
    triggerHaptic('tick');
    Keyboard.dismiss();
    setFocusedField(null);
    setMode(nextMode);
    setErrorMsg(null);
    setInfoMsg(null);
    if (scrollYRef.current > 4) {
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
    }
  };

  const handleFieldFocus = (field: Exclude<FocusField, null>) => {
    setFocusedField(field);
    setTimeout(() => scrollToFocused(field), 130);
  };

  const handleVerifyOtp = async () => {
    Keyboard.dismiss();
    setErrorMsg(null);
    setInfoMsg(null);
    const cleanCode = otpCode.trim().replace(/\D/g, '');
    if (cleanCode.length !== 6) {
      setErrorMsg('Enter the 6-digit verification code sent to your email.');
      return;
    }

    triggerHaptic('confirm');
    setSubmitting(true);
    const res = await verifyEmailOtp(otpEmail, cleanCode);
    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error || 'Incorrect verification code.');
      return;
    }

    playActionPring();
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || resending || !otpEmail) return;
    triggerHaptic('tick');
    setErrorMsg(null);
    setInfoMsg(null);
    setResending(true);
    const res = await resendEmailOtp(otpEmail);
    setResending(false);

    if (!res.ok) {
      setErrorMsg(res.error || 'Could not resend verification code.');
      return;
    }

    setResendCooldown(45);
    setInfoMsg(`A fresh 6-digit code was sent to ${otpEmail}.`);
  };

  const handleSubmit = async () => {
    if (mode === 'verify') {
      await handleVerifyOtp();
      return;
    }

    Keyboard.dismiss();
    setErrorMsg(null);
    setInfoMsg(null);

    if (mode === 'signup') {
      if (!username || username.length < 3) {
        setErrorMsg('Choose a unique username of at least 3 characters.');
        return;
      }
      if (usernameState.status === 'taken') {
        setErrorMsg(usernameState.message || 'That username is already taken.');
        return;
      }
      if (!strength.isStrong) {
        setErrorMsg(
          'Please meet all password requirements (8+ chars, uppercase, lowercase, number, and symbol).'
        );
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Passwords do not match.');
        return;
      }
    }

    triggerHaptic('confirm');
    setSubmitting(true);
    const res =
      mode === 'signin'
        ? await signInWithEmail(email, password)
        : await signUpWithEmail(email, password, displayName, username);
    setSubmitting(false);

    if (res.needsOtpVerification) {
      const targetEmail = res.email || email.trim().toLowerCase();
      setOtpEmail(targetEmail);
      setOtpCode('');
      setResendCooldown(45);
      setMode('verify');
      setErrorMsg(null);
      setInfoMsg(`We sent a 6-digit code to ${targetEmail}.`);
      return;
    }

    if (!res.ok) {
      setErrorMsg(res.error || 'Authentication failed.');
      return;
    }

    playActionPring();
  };

  const strengthColor =
    strength.score === 5
      ? Palette.sage
      : strength.score >= 3
      ? Palette.goldLight
      : Palette.coral;

  const tabIndicatorWidth = tabsWidth > 0 ? (tabsWidth - 8) / 2 : 0;

  return (
    <Modal
      visible={rendered}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <View style={styles.modalHost}>
        {/* Static GPU-cached blurred cinema backdrop */}
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { opacity }]}
        >
          <AuthPosterBackdrop posterUrls={posterUrls} />
        </Animated.View>

        <Animated.View
          style={[
            styles.modalHost,
            {
              paddingTop: Math.max(insets.top, 14),
              opacity,
              transform: [{ translateY }],
            },
          ]}
        >
          {/* Floating Minimal Top Bar */}
          <View style={styles.topBar}>
            <View style={styles.brandPill}>
              <View style={styles.brandDot} />
              <Text selectable={false} style={styles.brandPillText}>
                FILMFLEX
              </Text>
            </View>

            <Pressable onPress={handleClose} hitSlop={10} style={styles.closeBtn}>
              <CloseIcon size={17} color={Palette.glassInk} />
            </Pressable>
          </View>

          <ScrollView
            ref={scrollViewRef}
            style={{ flex: 1 }}
            onScroll={(e) => {
              scrollYRef.current = e.nativeEvent.contentOffset.y;
            }}
            scrollEventThrottle={64}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.scrollContent,
              {
                paddingBottom:
                  Math.max(insets.bottom, 24) +
                  (keyboardHeight > 0
                    ? keyboardHeight + 48
                    : isGalleryExpanded
                    ? GALLERY_HERO_HEIGHT + 32
                    : 36),
              },
            ]}
          >
            {/* Edge-to-Edge Dual-Ribbon Moving Poster Gallery */}
            <MovingPosterGallery
              posterUrls={posterUrls}
              expanded={isGalleryExpanded}
            />

            {/* Pure GPU-translated Form Stage for silky-smooth Sign In <-> Create Account slide */}
            <Reanimated.View style={[styles.formStage, formStageStyle]}>
              <View style={styles.heroText}>
                <Text selectable={false} style={styles.title}>
                  {mode === 'verify'
                    ? 'Verify Your Email'
                    : mode === 'signin'
                    ? 'Welcome Back!'
                    : 'Join FilmFlex'}
                </Text>
                <Text selectable={false} style={styles.subtitle}>
                  {mode === 'verify'
                    ? `Enter the 6-digit code sent to ${otpEmail}`
                    : authPromptReason ||
                      (mode === 'signin'
                        ? 'Your film diary, ratings & friend picks await.'
                        : 'Claim your @username and start logging cinema.')}
                </Text>
              </View>

              {mode !== 'verify' ? (
                <View
                  onLayout={(e) => setTabsWidth(e.nativeEvent.layout.width)}
                  style={styles.modeTabs}
                >
                  {tabIndicatorWidth > 0 ? (
                    <Reanimated.View
                      pointerEvents="none"
                      style={[
                        styles.modeTabIndicator,
                        { width: tabIndicatorWidth },
                        slidingPillStyle,
                      ]}
                    />
                  ) : null}

                  <Pressable
                    onPress={() => switchMode('signin')}
                    style={styles.modeTab}
                  >
                    <Text
                      selectable={false}
                      style={[
                        styles.modeTabText,
                        mode === 'signin' && styles.modeTabTextActive,
                      ]}
                    >
                      Sign In
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => switchMode('signup')}
                    style={styles.modeTab}
                  >
                    <Text
                      selectable={false}
                      style={[
                        styles.modeTabText,
                        mode === 'signup' && styles.modeTabTextActive,
                      ]}
                    >
                      Create Account
                    </Text>
                  </Pressable>
                </View>
              ) : null}

              {/* Frosted Pill Form Container */}
              <View
                onLayout={(e) => {
                  formOffsetY.current = e.nativeEvent.layout.y;
                  if (keyboardHeight > 0 && focusedField) {
                    scrollToFocused(focusedField);
                  }
                }}
                style={styles.form}
              >
                {mode === 'verify' ? (
                  <View style={styles.verifyBox}>
                    <View
                      onLayout={(e) => {
                        fieldOffsets.current.otp = e.nativeEvent.layout.y;
                      }}
                      style={styles.fieldGroup}
                    >
                      <Text selectable={false} style={styles.label}>
                        6-Digit Verification Code
                      </Text>
                      <View
                        style={[
                          styles.otpInputRow,
                          focusedField === 'otp' && styles.inputRowFocused,
                        ]}
                      >
                        <TextInput
                          value={otpCode}
                          onChangeText={(val) =>
                            setOtpCode(val.replace(/\D/g, '').slice(0, 6))
                          }
                          onFocus={() => handleFieldFocus('otp')}
                          onBlur={() => setFocusedField(null)}
                          placeholder="000000"
                          placeholderTextColor={Palette.textMuted}
                          keyboardType="number-pad"
                          maxLength={6}
                          textAlign="center"
                          style={styles.otpInput}
                        />
                      </View>
                    </View>

                    <View style={styles.otpActionRow}>
                      <Pressable
                        onPress={handleResendOtp}
                        disabled={resendCooldown > 0 || resending}
                        hitSlop={8}
                      >
                        <Text
                          selectable={false}
                          style={[
                            styles.otpLink,
                            (resendCooldown > 0 || resending) && styles.otpLinkDisabled,
                          ]}
                        >
                          {resending
                            ? 'Sending...'
                            : resendCooldown > 0
                            ? `Resend in ${resendCooldown}s`
                            : 'Resend Code'}
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={() => switchMode('signup')}
                        hitSlop={8}
                      >
                        <Text selectable={false} style={styles.otpSecondaryLink}>
                          Change Email
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ) : null}

                {mode === 'signup' ? (
                  <View style={styles.signupFieldsGroup}>
                    <View
                      onLayout={(e) => {
                        fieldOffsets.current.displayName =
                          e.nativeEvent.layout.y;
                      }}
                      style={styles.fieldGroup}
                    >
                      <Text selectable={false} style={styles.label}>
                        Display Name
                      </Text>
                      <View
                        style={[
                          styles.inputRow,
                          focusedField === 'displayName' &&
                            styles.inputRowFocused,
                        ]}
                      >
                        <View style={styles.leadingIconBox}>
                          <AppIcon
                            name="person"
                            size={16}
                            color={
                              focusedField === 'displayName'
                                ? Palette.goldLight
                                : Palette.textSecondary
                            }
                          />
                        </View>
                        <TextInput
                          value={displayName}
                          onChangeText={setDisplayName}
                          onFocus={() => handleFieldFocus('displayName')}
                          onBlur={() => setFocusedField(null)}
                          placeholder="Alex Mercer"
                          placeholderTextColor={Palette.textMuted}
                          autoCapitalize="words"
                          style={styles.inputFlex}
                        />
                      </View>
                    </View>

                    <View
                      onLayout={(e) => {
                        fieldOffsets.current.username = e.nativeEvent.layout.y;
                      }}
                      style={styles.fieldGroup}
                    >
                      <Text selectable={false} style={styles.label}>
                        Username
                      </Text>
                      <View
                        style={[
                          styles.inputRow,
                          focusedField === 'username' && styles.inputRowFocused,
                          usernameState.status === 'available' &&
                            styles.inputRowSuccess,
                          usernameState.status === 'taken' &&
                            styles.inputRowError,
                        ]}
                      >
                        <View style={styles.leadingIconBox}>
                          <Text selectable={false} style={styles.atSign}>
                            @
                          </Text>
                        </View>
                        <TextInput
                          value={username}
                          onChangeText={(val) =>
                            setUsername(normalizeUsernameInput(val))
                          }
                          onFocus={() => handleFieldFocus('username')}
                          onBlur={() => setFocusedField(null)}
                          placeholder="alex_cinema"
                          placeholderTextColor={Palette.textMuted}
                          autoCapitalize="none"
                          autoCorrect={false}
                          style={styles.inputFlex}
                        />
                        {usernameState.status === 'checking' ? (
                          <ActivityIndicator
                            size="small"
                            color={Palette.textSecondary}
                          />
                        ) : usernameState.status === 'available' ? (
                          <AppIcon name="check" size={16} color={Palette.sage} />
                        ) : usernameState.status === 'taken' ? (
                          <AppIcon
                            name="close"
                            size={16}
                            color={Palette.coral}
                          />
                        ) : null}
                      </View>
                      {usernameState.message ? (
                        <Text
                          selectable={false}
                          style={[
                            styles.helperMsg,
                            usernameState.status === 'available'
                              ? { color: Palette.sage }
                              : usernameState.status === 'taken'
                              ? { color: Palette.coral }
                              : { color: Palette.textSecondary },
                          ]}
                        >
                          {usernameState.message}
                        </Text>
                      ) : (
                        <Text selectable={false} style={styles.helperMsg}>
                          3–20 lowercase letters, numbers, or underscores (_)
                        </Text>
                      )}
                    </View>
                  </View>
                ) : null}

              {mode !== 'verify' ? (
                <>
                <View
                  onLayout={(e) => {
                    fieldOffsets.current.email = e.nativeEvent.layout.y;
                  }}
                  style={styles.fieldGroup}
                >
                  <Text selectable={false} style={styles.label}>
                    Email
                  </Text>
                  <View
                    style={[
                      styles.inputRow,
                      focusedField === 'email' && styles.inputRowFocused,
                    ]}
                  >
                    <View style={styles.leadingIconBox}>
                      <AppIcon
                        name="send"
                        size={15}
                        color={
                          focusedField === 'email'
                            ? Palette.goldLight
                            : Palette.textSecondary
                        }
                      />
                    </View>
                    <TextInput
                      value={email}
                      onChangeText={setEmail}
                      onFocus={() => handleFieldFocus('email')}
                      onBlur={() => setFocusedField(null)}
                      placeholder="Your Email"
                      placeholderTextColor={Palette.textMuted}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                      style={styles.inputFlex}
                    />
                  </View>
                </View>

                <View
                  onLayout={(e) => {
                    fieldOffsets.current.password = e.nativeEvent.layout.y;
                  }}
                  style={styles.fieldGroup}
                >
                  <Text selectable={false} style={styles.label}>
                    Password
                  </Text>
                  <View
                    style={[
                      styles.inputRow,
                      focusedField === 'password' && styles.inputRowFocused,
                    ]}
                  >
                    <View style={styles.leadingIconBox}>
                      <AppIcon
                        name="lock"
                        size={16}
                        color={
                          focusedField === 'password'
                            ? Palette.goldLight
                            : Palette.textSecondary
                        }
                      />
                    </View>
                    <TextInput
                      value={password}
                      onChangeText={setPassword}
                      onFocus={() => handleFieldFocus('password')}
                      onBlur={() => setFocusedField(null)}
                      placeholder={
                        mode === 'signup'
                          ? 'Create a strong password'
                          : 'Your Password'
                      }
                      placeholderTextColor={Palette.textMuted}
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                      autoCorrect={false}
                      style={styles.inputFlex}
                    />
                    <Pressable
                      onPress={() => setShowPassword((prev) => !prev)}
                      hitSlop={10}
                      style={styles.eyeBtn}
                    >
                      <AppIcon
                        name={showPassword ? 'visibility_off' : 'visibility'}
                        size={18}
                        color={Palette.textSecondary}
                      />
                    </Pressable>
                  </View>

                  {/* Password Strength Specifier (Create Account) */}
                  {mode === 'signup' ? (
                    <View style={styles.strengthBox}>
                      <View style={styles.strengthTop}>
                        <View style={styles.strengthBars}>
                          {[1, 2, 3, 4, 5].map((step) => (
                            <View
                              key={step}
                              style={[
                                styles.strengthSegment,
                                password.length > 0 &&
                                  step <= strength.score && {
                                    backgroundColor: strengthColor,
                                  },
                              ]}
                            />
                          ))}
                        </View>
                        <Text
                          selectable={false}
                          style={[
                            styles.strengthLabel,
                            password.length > 0 && { color: strengthColor },
                          ]}
                        >
                          {password.length === 0 ? 'Required' : strength.label}
                        </Text>
                      </View>

                      <View style={styles.rulesGrid}>
                        {[
                          {
                            key: 'len',
                            label: '8+ characters',
                            met: strength.minLength,
                          },
                          {
                            key: 'upper',
                            label: 'Uppercase (A-Z)',
                            met: strength.hasUpper,
                          },
                          {
                            key: 'lower',
                            label: 'Lowercase (a-z)',
                            met: strength.hasLower,
                          },
                          {
                            key: 'num',
                            label: 'Number (0-9)',
                            met: strength.hasNumber,
                          },
                          {
                            key: 'spec',
                            label: 'Symbol (!@#$)',
                            met: strength.hasSpecial,
                          },
                        ].map((rule) => (
                          <View key={rule.key} style={styles.ruleItem}>
                            <AppIcon
                              name={rule.met ? 'check' : 'star_outline'}
                              size={12}
                              color={
                                rule.met ? Palette.sage : Palette.textMuted
                              }
                            />
                            <Text
                              selectable={false}
                              style={[
                                styles.ruleText,
                                rule.met && styles.ruleTextMet,
                              ]}
                            >
                              {rule.label}
                            </Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  ) : null}
                </View>

                {mode === 'signup' ? (
                  <View
                    onLayout={(e) => {
                      fieldOffsets.current.confirmPassword =
                        e.nativeEvent.layout.y;
                    }}
                    style={styles.fieldGroup}
                  >
                    <Text selectable={false} style={styles.label}>
                      Confirm Password
                    </Text>
                    <View
                      style={[
                        styles.inputRow,
                        focusedField === 'confirmPassword' &&
                          styles.inputRowFocused,
                        confirmPassword.length > 0 &&
                          (passwordsMatch
                            ? styles.inputRowSuccess
                            : styles.inputRowError),
                      ]}
                    >
                      <View style={styles.leadingIconBox}>
                        <AppIcon
                          name="lock"
                          size={16}
                          color={
                            focusedField === 'confirmPassword'
                              ? Palette.goldLight
                              : Palette.textSecondary
                          }
                        />
                      </View>
                      <TextInput
                        value={confirmPassword}
                        onChangeText={setConfirmPassword}
                        onFocus={() => handleFieldFocus('confirmPassword')}
                        onBlur={() => setFocusedField(null)}
                        placeholder="Re-enter password"
                        placeholderTextColor={Palette.textMuted}
                        secureTextEntry={!showConfirmPassword}
                        autoCapitalize="none"
                        autoCorrect={false}
                        style={styles.inputFlex}
                      />
                      <Pressable
                        onPress={() => setShowConfirmPassword((prev) => !prev)}
                        hitSlop={10}
                        style={styles.eyeBtn}
                      >
                        <AppIcon
                          name={
                            showConfirmPassword
                              ? 'visibility_off'
                              : 'visibility'
                          }
                          size={18}
                          color={Palette.textSecondary}
                        />
                      </Pressable>
                    </View>
                    {confirmPassword.length > 0 ? (
                      <Text
                        selectable={false}
                        style={[
                          styles.helperMsg,
                          {
                            color: passwordsMatch
                              ? Palette.sage
                              : Palette.coral,
                          },
                        ]}
                      >
                        {passwordsMatch
                          ? 'Passwords match'
                          : 'Passwords do not match'}
                      </Text>
                    ) : null}
                  </View>
                ) : null}
                </>
              ) : null}

                {errorMsg ? (
                  <View style={styles.errorBox}>
                    <Text selectable={false} style={styles.errorText}>
                      {errorMsg}
                    </Text>
                  </View>
                ) : null}

                {infoMsg ? (
                  <View style={styles.infoBox}>
                    <Text selectable={false} style={styles.infoText}>
                      {infoMsg}
                    </Text>
                  </View>
                ) : null}

                <GoldButton
                  variant="accent"
                  label={
                    submitting
                      ? mode === 'verify'
                        ? 'Verifying...'
                        : mode === 'signin'
                        ? 'Signing in...'
                        : 'Creating account...'
                      : mode === 'verify'
                      ? 'Verify & Continue'
                      : mode === 'signin'
                      ? 'Login'
                      : 'Create Account'
                  }
                  icon={
                    mode === 'verify'
                      ? 'check'
                      : mode === 'signin'
                      ? 'person'
                      : 'person_add'
                  }
                  onPress={handleSubmit}
                  disabled={submitting}
                  style={styles.submitBtn}
                />

                <Text selectable={false} style={styles.footerCaption}>
                  Private cinema diary · Synced across your devices
                </Text>
              </View>
            </Reanimated.View>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalHost: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  brandPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(18, 22, 32, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(244, 246, 250, 0.14)',
  },
  brandDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: Palette.goldLight,
  },
  brandPillText: {
    color: Palette.textPrimary,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(18, 22, 32, 0.80)',
    borderWidth: 1,
    borderColor: 'rgba(244, 246, 250, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    position: 'relative',
    paddingTop: 4,
  },
  formStage: {
    paddingHorizontal: 22,
    gap: 14,
  },
  heroText: {
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
  },
  title: {
    color: Palette.textPrimary,
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -0.5,
    textAlign: 'center',
  },
  subtitle: {
    color: Palette.textSecondary,
    fontSize: 13.5,
    lineHeight: 19,
    textAlign: 'center',
    maxWidth: 300,
  },
  noticeBox: {
    padding: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(240, 214, 163, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(240, 214, 163, 0.35)',
  },
  noticeText: {
    color: Palette.goldLight,
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
  },
  verifyBox: {
    gap: 12,
  },
  otpInputRow: {
    height: 62,
    borderRadius: 20,
    backgroundColor: 'rgba(16, 20, 30, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(240, 214, 163, 0.34)',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  otpInput: {
    color: Palette.goldLight,
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: 10,
    paddingVertical: 0,
  },
  otpActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  otpLink: {
    color: Palette.goldLight,
    fontSize: 13,
    fontWeight: '700',
  },
  otpLinkDisabled: {
    color: Palette.textMuted,
  },
  otpSecondaryLink: {
    color: Palette.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  modeTabs: {
    position: 'relative',
    flexDirection: 'row',
    padding: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(18, 22, 32, 0.86)',
    borderWidth: 1,
    borderColor: 'rgba(244, 246, 250, 0.13)',
    overflow: 'hidden',
  },
  modeTabIndicator: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.24)',
  },
  modeTab: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 999,
    alignItems: 'center',
    zIndex: 1,
  },
  modeTabText: {
    color: Palette.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  modeTabTextActive: {
    color: Palette.glassInk,
    fontWeight: '800',
  },
  form: {
    gap: 13,
  },
  signupFieldsGroup: {
    gap: 13,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    color: Palette.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    marginLeft: 8,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 54,
    borderRadius: 27,
    paddingHorizontal: 10,
    backgroundColor: 'rgba(20, 24, 34, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(244, 246, 250, 0.14)',
    gap: 10,
  },
  inputRowFocused: {
    borderColor: 'rgba(240, 214, 163, 0.56)',
    backgroundColor: 'rgba(24, 29, 41, 0.94)',
  },
  inputRowSuccess: {
    borderColor: 'rgba(126, 191, 157, 0.65)',
  },
  inputRowError: {
    borderColor: 'rgba(224, 122, 122, 0.65)',
  },
  leadingIconBox: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(244, 246, 250, 0.07)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  atSign: {
    color: Palette.goldLight,
    fontSize: 15,
    fontWeight: '800',
  },
  inputFlex: {
    flex: 1,
    color: Palette.textPrimary,
    fontSize: 14.5,
    paddingVertical: 0,
    paddingRight: 8,
  },
  eyeBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  helperMsg: {
    color: Palette.textMuted,
    fontSize: 11.5,
    fontWeight: '600',
    marginLeft: 10,
  },
  strengthBox: {
    marginTop: 4,
    padding: 13,
    borderRadius: 20,
    backgroundColor: 'rgba(18, 22, 32, 0.84)',
    borderWidth: 1,
    borderColor: 'rgba(244, 246, 250, 0.12)',
    gap: 10,
  },
  strengthTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  strengthBars: {
    flex: 1,
    flexDirection: 'row',
    gap: 5,
  },
  strengthSegment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(244, 246, 250, 0.12)',
  },
  strengthLabel: {
    color: Palette.textMuted,
    fontSize: 11.5,
    fontWeight: '700',
    minWidth: 52,
    textAlign: 'right',
  },
  rulesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  ruleItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minWidth: '45%',
  },
  ruleText: {
    color: Palette.textMuted,
    fontSize: 11.5,
    fontWeight: '600',
  },
  ruleTextMet: {
    color: Palette.sage,
  },
  errorBox: {
    padding: 12,
    borderRadius: 16,
    backgroundColor: Palette.coralTint,
    borderWidth: 1,
    borderColor: 'rgba(224, 122, 122, 0.45)',
  },
  errorText: {
    color: Palette.coral,
    fontSize: 12.5,
    lineHeight: 17,
  },
  infoBox: {
    padding: 12,
    borderRadius: 16,
    backgroundColor: Palette.sageTint,
    borderWidth: 1,
    borderColor: 'rgba(126, 191, 157, 0.45)',
  },
  infoText: {
    color: Palette.sage,
    fontSize: 12.5,
    lineHeight: 17,
  },
  submitBtn: {
    marginTop: 6,
    height: 54,
    borderRadius: 27,
  },
  footerCaption: {
    color: Palette.textMuted,
    fontSize: 11.5,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 4,
  },
});
