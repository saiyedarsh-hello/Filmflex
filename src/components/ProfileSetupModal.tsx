import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GoldButton } from '@/components/GoldButton';
import { AppIcon, CloseIcon } from '@/components/Icons';
import { DISCOVER_GENRES, Palette } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useModalTransition } from '@/hooks/useModalTransition';
import { normalizeUsernameInput } from '@/lib/validation';

const GENRE_CHOICES = DISCOVER_GENRES.filter((g) => g !== 'All');

export function ProfileSetupModal() {
  const insets = useSafeAreaInsets();
  const {
    user,
    profile,
    profileSetupVisible,
    closeProfileSetup,
    checkUsernameAvailable,
    saveProfilePreferences,
  } = useAuth();

  const isVisible = profileSetupVisible && Boolean(user);
  const { rendered, opacity, translateY, animateClose } = useModalTransition(isVisible, 26);

  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [selectedGenres, setSelectedGenres] = useState<string[]>([]);
  const [isPublic, setIsPublic] = useState(true);
  const [usernameState, setUsernameState] = useState<{
    status: 'idle' | 'checking' | 'available' | 'taken';
    message: string | null;
  }>({ status: 'idle', message: null });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const isFirstSetup = !profile?.username;

  useEffect(() => {
    if (!profileSetupVisible) return;
    const defaultName =
      profile?.display_name || user?.email?.split('@')[0] || '';
    const defaultUsername =
      profile?.username ||
      normalizeUsernameInput(defaultName);

    setUsername(defaultUsername);
    setDisplayName(defaultName);
    setBio(profile?.bio || '');
    setSelectedGenres(profile?.favorite_genres || []);
    setIsPublic(profile?.is_public ?? true);
    setErrorMsg(null);
    setUsernameState({ status: 'idle', message: null });
  }, [profile, profileSetupVisible, user?.email]);

  useEffect(() => {
    if (!profileSetupVisible || !user) return;
    if (!username) {
      setUsernameState({ status: 'idle', message: null });
      return;
    }

    if (username.length < 3) {
      setUsernameState({
        status: 'taken',
        message: 'Username must be 3-20 lowercase letters, numbers, or underscores.',
      });
      return;
    }

    let active = true;
    setUsernameState({ status: 'checking', message: 'Checking availability...' });

    const timer = setTimeout(async () => {
      const res = await checkUsernameAvailable(username);
      if (!active) return;
      if (res.valid && res.available) {
        setUsernameState({ status: 'available', message: `@${username} is available` });
      } else {
        setUsernameState({
          status: 'taken',
          message: res.reason || 'That username is already taken.',
        });
      }
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [checkUsernameAvailable, profileSetupVisible, user, username]);

  if (!rendered || !user) return null;

  const handleClose = () => animateClose(closeProfileSetup);

  const toggleGenre = (genre: string) => {
    setSelectedGenres((prev) =>
      prev.includes(genre) ? prev.filter((g) => g !== genre) : [...prev, genre]
    );
  };

  const handleSave = async () => {
    setErrorMsg(null);
    setSaving(true);

    const check = await checkUsernameAvailable(username);
    if (!check.valid || !check.available) {
      setSaving(false);
      setErrorMsg(check.reason || 'Choose another username.');
      return;
    }

    const res = await saveProfilePreferences({
      username,
      display_name: displayName,
      bio,
      favorite_genres: selectedGenres,
      is_public: isPublic,
    });

    setSaving(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Could not save profile.');
    }
  };

  return (
    <Modal
      visible={rendered}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={isFirstSetup ? undefined : handleClose}
    >
      <View style={styles.modalHost}>
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.canvasLayer, { opacity }]}
        />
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
          <View style={styles.topBar}>
            <View style={{ flex: 1 }}>
              <Text selectable={false} style={styles.title}>
                {isFirstSetup ? 'Set Up Your Profile' : 'Edit Profile & Preferences'}
              </Text>
              <Text selectable={false} style={styles.subtitle}>
                Choose your unique @username and movie/show genres.
              </Text>
            </View>
            {!isFirstSetup ? (
              <Pressable onPress={handleClose} hitSlop={10} style={styles.closeBtn}>
                <CloseIcon size={18} color={Palette.glassInk} />
              </Pressable>
            ) : null}
          </View>

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 12}
          style={{ flex: 1 }}
        >
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            contentContainerStyle={[
              styles.form,
              { paddingBottom: Math.max(insets.bottom, 24) + 80 },
            ]}
          >
            <View style={styles.fieldGroup}>
              <Text selectable={false} style={styles.label}>
                Username (unique, like Instagram)
              </Text>
              <View
                style={[
                  styles.usernameBox,
                  usernameState.status === 'available' && styles.usernameBoxSuccess,
                  usernameState.status === 'taken' && styles.usernameBoxError,
                ]}
              >
                <Text selectable={false} style={styles.atSign}>
                  @
                </Text>
                <TextInput
                  value={username}
                  onChangeText={(val) => setUsername(normalizeUsernameInput(val))}
                  placeholder="cinephile_99"
                  placeholderTextColor={Palette.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={styles.usernameInput}
                />
                {usernameState.status === 'checking' ? (
                  <ActivityIndicator size="small" color={Palette.textSecondary} />
                ) : usernameState.status === 'available' ? (
                  <AppIcon name="check" size={16} color={Palette.sage} />
                ) : usernameState.status === 'taken' ? (
                  <AppIcon name="close" size={16} color={Palette.coral} />
                ) : null}
              </View>
              {usernameState.message ? (
                <Text
                  selectable={false}
                  style={[
                    styles.helperText,
                    usernameState.status === 'available'
                      ? { color: Palette.sage }
                      : usernameState.status === 'taken'
                      ? { color: Palette.coral }
                      : { color: Palette.textSecondary },
                  ]}
                >
                  {usernameState.message}
                </Text>
              ) : null}
            </View>

            <View style={styles.fieldGroup}>
              <Text selectable={false} style={styles.label}>
                Display Name
              </Text>
              <TextInput
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="Your Name"
                placeholderTextColor={Palette.textMuted}
                style={styles.input}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text selectable={false} style={styles.label}>
                Bio / Cinema Vibe
              </Text>
              <TextInput
                value={bio}
                onChangeText={setBio}
                placeholder="Sci-fi, slow-burn thrillers, and late night classics..."
                placeholderTextColor={Palette.textMuted}
                multiline
                maxLength={140}
                style={[styles.input, styles.bioInput]}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text selectable={false} style={styles.label}>
                Favorite Genres ({selectedGenres.length} selected)
              </Text>
              <View style={styles.genresWrap}>
                {GENRE_CHOICES.map((genre) => {
                  const active = selectedGenres.includes(genre);
                  return (
                    <Pressable
                      key={genre}
                      onPress={() => toggleGenre(genre)}
                      style={[styles.genrePill, active && styles.genrePillActive]}
                    >
                      {active ? (
                        <AppIcon name="check" size={12} color={Palette.glassInk} />
                      ) : null}
                      <Text
                        selectable={false}
                        style={[styles.genreText, active && styles.genreTextActive]}
                      >
                        {genre}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text selectable={false} style={styles.switchTitle}>
                  Public Profile
                </Text>
                <Text selectable={false} style={styles.switchSub}>
                  Allow others to find you, follow you, and see your logged lists.
                </Text>
              </View>
              <Switch
                value={isPublic}
                onValueChange={setIsPublic}
                trackColor={{ false: Palette.cardElevated, true: Palette.goldDark }}
                thumbColor="#FFFFFF"
              />
            </View>

            {errorMsg ? (
              <View style={styles.errorBox}>
                <Text selectable={false} style={styles.errorText}>
                  {errorMsg}
                </Text>
              </View>
            ) : null}

            <GoldButton
              label={saving ? 'Saving Profile...' : 'Save Profile'}
              icon="check"
              onPress={handleSave}
              disabled={saving}
              style={{ marginTop: 4 }}
            />
          </ScrollView>
        </KeyboardAvoidingView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalHost: {
    flex: 1,
  },
  canvasLayer: {
    backgroundColor: Palette.canvas,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
  },
  title: {
    color: Palette.textPrimary,
    fontSize: 19,
    fontWeight: '800',
  },
  subtitle: {
    color: Palette.textSecondary,
    fontSize: 12.5,
    lineHeight: 17,
    marginTop: 2,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Palette.glassBg,
    borderWidth: 1,
    borderColor: Palette.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  form: {
    paddingHorizontal: 20,
    paddingTop: 18,
    gap: 16,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    color: Palette.textSecondary,
    fontSize: 11.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  usernameBox: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderRadius: 14,
    paddingHorizontal: 14,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    gap: 6,
  },
  usernameBoxSuccess: {
    borderColor: 'rgba(126, 191, 157, 0.65)',
  },
  usernameBoxError: {
    borderColor: 'rgba(224, 122, 122, 0.65)',
  },
  atSign: {
    color: Palette.goldLight,
    fontSize: 15,
    fontWeight: '700',
  },
  usernameInput: {
    flex: 1,
    color: Palette.textPrimary,
    fontSize: 14.5,
    paddingVertical: 0,
  },
  helperText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  input: {
    minHeight: 48,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    color: Palette.textPrimary,
    fontSize: 14.5,
  },
  bioInput: {
    minHeight: 82,
    textAlignVertical: 'top',
  },
  genresWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  genrePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  genrePillActive: {
    backgroundColor: Palette.glassBg,
    experimental_backgroundImage: Palette.glassGradient,
    borderColor: Palette.glassBorder,
  },
  genreText: {
    color: Palette.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  genreTextActive: {
    color: Palette.glassInk,
    fontWeight: '700',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  switchTitle: {
    color: Palette.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  switchSub: {
    color: Palette.textSecondary,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
  },
  errorBox: {
    padding: 11,
    borderRadius: 12,
    backgroundColor: Palette.coralTint,
    borderWidth: 1,
    borderColor: 'rgba(224, 122, 122, 0.45)',
  },
  errorText: {
    color: Palette.coral,
    fontSize: 12.5,
    lineHeight: 17,
  },
});
