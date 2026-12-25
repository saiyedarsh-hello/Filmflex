import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import {
  backendFetch,
  clearStoredAuthSession,
  readStoredAuthSession,
  saveStoredAuthSession,
  type AuthUser,
  type StoredAuthSession,
} from '@/lib/backend-auth';
import { serializeShowcaseMedia } from '@/lib/showcase';
import { evaluatePasswordStrength, USERNAME_REGEX } from '@/lib/validation';
import type { Media } from '@/types/media';
import type { UserProfile } from '@/types/social';

interface AuthActionResult {
  ok: boolean;
  error?: string;
  needsOtpVerification?: boolean;
  email?: string;
}

interface ProfilePreferencesInput {
  username: string;
  display_name: string;
  bio: string;
  favorite_genres: string[];
  favorite_media_ids?: string[];
  is_public: boolean;
}

interface AuthContextValue {
  session: StoredAuthSession | null;
  user: AuthUser | null;
  profile: UserProfile | null;
  isSignedIn: boolean;
  isAuthLoading: boolean;
  needsOnboarding: boolean;
  authModalVisible: boolean;
  authPromptReason: string | null;
  openAuthModal: (reason?: string) => void;
  closeAuthModal: () => void;
  requireAuth: (reason?: string) => boolean;
  profileSetupVisible: boolean;
  openProfileSetup: () => void;
  closeProfileSetup: () => void;
  signInWithEmail: (email: string, password: string) => Promise<AuthActionResult>;
  signUpWithEmail: (
    email: string,
    password: string,
    displayName?: string,
    username?: string
  ) => Promise<AuthActionResult>;
  verifyEmailOtp: (email: string, code: string) => Promise<AuthActionResult>;
  resendEmailOtp: (email: string) => Promise<AuthActionResult>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<UserProfile | null>;
  checkUsernameAvailable: (
    username: string
  ) => Promise<{ valid: boolean; available: boolean; reason?: string }>;
  saveProfilePreferences: (input: ProfilePreferencesInput) => Promise<AuthActionResult>;
  saveShowcase: (movies: Media[]) => Promise<AuthActionResult>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<StoredAuthSession | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  const [authModalVisible, setAuthModalVisible] = useState(false);
  const [authPromptReason, setAuthPromptReason] = useState<string | null>(null);
  const [profileSetupVisible, setProfileSetupVisible] = useState(false);

  const user = session?.user ?? null;
  const isSignedIn = Boolean(user && session?.token);
  const needsOnboarding = Boolean(user && (!profile || !profile.username));

  useEffect(() => {
    let active = true;

    const bootstrapSession = async () => {
      const stored = await readStoredAuthSession();
      if (!active) return;

      if (!stored) {
        setIsAuthLoading(false);
        return;
      }

      setSession(stored);

      const res = await backendFetch<{
        ok?: boolean;
        token?: string;
        user?: AuthUser;
        profile?: UserProfile | null;
      }>('/api/auth/me', {
        token: stored.token,
        skipNetworkFailureReport: true,
      });

      if (!active) return;

      if (res.status === 401 || res.status === 403) {
        await clearStoredAuthSession();
        if (!active) return;
        setSession(null);
        setProfile(null);
      } else if (res.ok && res.data?.user && res.data?.token) {
        const refreshed: StoredAuthSession = {
          token: res.data.token,
          user: res.data.user,
        };
        await saveStoredAuthSession(refreshed);
        if (!active) return;
        setSession(refreshed);
        setProfile(res.data.profile ?? null);
      }

      setIsAuthLoading(false);
    };

    void bootstrapSession();

    return () => {
      active = false;
    };
  }, []);

  const openAuthModal = useCallback((reason?: string) => {
    setAuthPromptReason(reason || null);
    setAuthModalVisible(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalVisible(false);
    setAuthPromptReason(null);
  }, []);

  const requireAuth = useCallback(
    (reason?: string) => {
      if (user) return true;
      openAuthModal(reason);
      return false;
    },
    [openAuthModal, user]
  );

  const openProfileSetup = useCallback(() => setProfileSetupVisible(true), []);
  const closeProfileSetup = useCallback(() => setProfileSetupVisible(false), []);

  const refreshProfile = useCallback(async () => {
    if (!session?.token) return null;
    const res = await backendFetch<{
      token?: string;
      user?: AuthUser;
      profile?: UserProfile | null;
    }>('/api/auth/me', { token: session.token });

    if (res.ok && res.data?.profile) {
      setProfile(res.data.profile);
      return res.data.profile;
    }
    return null;
  }, [session?.token]);

  const applyAuthenticatedSession = useCallback(
    async (nextToken: string, nextUser: AuthUser, nextProfile: UserProfile | null) => {
      const nextSession: StoredAuthSession = { token: nextToken, user: nextUser };
      await saveStoredAuthSession(nextSession);
      setSession(nextSession);
      setProfile(nextProfile);
      setAuthModalVisible(false);
      setAuthPromptReason(null);
      if (!nextProfile || !nextProfile.username) {
        setProfileSetupVisible(true);
      }
    },
    []
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      const trimmedEmail = email.trim().toLowerCase();
      if (!trimmedEmail || !password) {
        return { ok: false, error: 'Enter both email and password.' };
      }

      const res = await backendFetch<{
        ok?: boolean;
        token?: string;
        user?: AuthUser;
        profile?: UserProfile | null;
        needsOtpVerification?: boolean;
        email?: string;
        error?: string;
      }>('/api/auth/login', {
        method: 'POST',
        body: { email: trimmedEmail, password },
        token: null,
      });

      if (!res.ok) {
        if (res.data?.needsOtpVerification) {
          return {
            ok: false,
            error: res.error || 'Please verify your email with the 6-digit code.',
            needsOtpVerification: true,
            email: res.data.email || trimmedEmail,
          };
        }
        return { ok: false, error: res.error || 'Invalid email or password.' };
      }

      if (res.data?.token && res.data?.user) {
        await applyAuthenticatedSession(
          res.data.token,
          res.data.user,
          res.data.profile ?? null
        );
      }

      return { ok: true };
    },
    [applyAuthenticatedSession]
  );

  const checkUsernameAvailable = useCallback(async (username: string) => {
    const clean = username.trim().toLowerCase();
    if (!USERNAME_REGEX.test(clean)) {
      return {
        valid: false,
        available: false,
        reason: 'Use 3-20 lowercase letters, numbers, or underscores.',
      };
    }

    const res = await backendFetch<{
      valid: boolean;
      available: boolean;
      reason?: string;
    }>(`/api/auth/check-username?username=${encodeURIComponent(clean)}`);

    if (!res.ok || !res.data) {
      return { valid: true, available: false, reason: 'Could not verify username.' };
    }

    return res.data;
  }, []);

  const signUpWithEmail = useCallback(
    async (
      email: string,
      password: string,
      displayName?: string,
      username?: string
    ): Promise<AuthActionResult> => {
      const trimmedEmail = email.trim().toLowerCase();
      const trimmedName = displayName?.trim() || trimmedEmail.split('@')[0];
      const cleanUsername = (username || '').trim().toLowerCase();

      if (!trimmedEmail || !trimmedEmail.includes('@')) {
        return { ok: false, error: 'Enter a valid email address.' };
      }

      const strength = evaluatePasswordStrength(password);
      if (!strength.isStrong) {
        return {
          ok: false,
          error:
            'Password must be 8+ characters with uppercase, lowercase, a number, and a symbol.',
        };
      }

      const res = await backendFetch<{
        ok?: boolean;
        needsOtpVerification?: boolean;
        email?: string;
        token?: string;
        user?: AuthUser;
        profile?: UserProfile | null;
      }>('/api/auth/signup', {
        method: 'POST',
        body: {
          email: trimmedEmail,
          password,
          displayName: trimmedName,
          username: cleanUsername,
        },
        token: null,
      });

      if (!res.ok) {
        return { ok: false, error: res.error || 'Could not create account.' };
      }

      if (res.data?.needsOtpVerification) {
        return {
          ok: true,
          needsOtpVerification: true,
          email: res.data.email || trimmedEmail,
        };
      }

      if (res.data?.token && res.data?.user) {
        await applyAuthenticatedSession(
          res.data.token,
          res.data.user,
          res.data.profile ?? null
        );
      }

      return { ok: true };
    },
    [applyAuthenticatedSession]
  );

  const verifyEmailOtp = useCallback(
    async (email: string, code: string): Promise<AuthActionResult> => {
      const res = await backendFetch<{
        ok?: boolean;
        token?: string;
        user?: AuthUser;
        profile?: UserProfile | null;
      }>('/api/auth/verify-otp', {
        method: 'POST',
        body: { email: email.trim().toLowerCase(), code: code.trim() },
        token: null,
      });

      if (!res.ok || !res.data?.token || !res.data?.user) {
        return {
          ok: false,
          error: res.error || 'Verification failed. Check your code and try again.',
        };
      }

      await applyAuthenticatedSession(
        res.data.token,
        res.data.user,
        res.data.profile ?? null
      );

      return { ok: true };
    },
    [applyAuthenticatedSession]
  );

  const resendEmailOtp = useCallback(async (email: string): Promise<AuthActionResult> => {
    const res = await backendFetch<{ ok?: boolean }>('/api/auth/resend-otp', {
      method: 'POST',
      body: { email: email.trim().toLowerCase() },
      token: null,
    });

    if (!res.ok) {
      return { ok: false, error: res.error || 'Could not resend verification code.' };
    }

    return { ok: true };
  }, []);

  const signOut = useCallback(async () => {
    await clearStoredAuthSession();
    setSession(null);
    setProfile(null);
    setProfileSetupVisible(false);
  }, []);

  const saveProfilePreferences = useCallback(
    async (input: ProfilePreferencesInput): Promise<AuthActionResult> => {
      if (!session?.token || !user?.id) {
        return { ok: false, error: 'You must be signed in to update your profile.' };
      }

      const cleanUsername = input.username.trim().toLowerCase();
      if (!USERNAME_REGEX.test(cleanUsername)) {
        return {
          ok: false,
          error: 'Username must be 3-20 lowercase letters, numbers, or underscores.',
        };
      }

      const res = await backendFetch<{ ok?: boolean; profile?: UserProfile | null }>(
        '/api/profile',
        {
          method: 'PUT',
          token: session.token,
          body: {
            username: cleanUsername,
            display_name: input.display_name.trim() || cleanUsername,
            bio: input.bio.trim(),
            favorite_genres: input.favorite_genres,
            favorite_media_ids:
              input.favorite_media_ids ?? profile?.favorite_media_ids ?? [],
            is_public: input.is_public,
          },
        }
      );

      if (!res.ok || !res.data?.profile) {
        return { ok: false, error: res.error || 'Could not save profile.' };
      }

      setProfile(res.data.profile);
      setProfileSetupVisible(false);
      return { ok: true };
    },
    [profile?.favorite_media_ids, session?.token, user?.id]
  );

  const saveShowcase = useCallback(
    async (movies: Media[]): Promise<AuthActionResult> => {
      if (!session?.token || !user?.id) {
        return { ok: false, error: 'You must be signed in to update your showcase.' };
      }

      const serialized = movies.slice(0, 5).map(serializeShowcaseMedia);
      const res = await backendFetch<{ ok?: boolean; profile?: UserProfile | null }>(
        '/api/profile',
        {
          method: 'PATCH',
          token: session.token,
          body: { favorite_media_ids: serialized },
        }
      );

      if (!res.ok || !res.data?.profile) {
        return { ok: false, error: res.error || 'Could not update showcase.' };
      }

      setProfile(res.data.profile);
      return { ok: true };
    },
    [session?.token, user?.id]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user,
      profile,
      isSignedIn,
      isAuthLoading,
      needsOnboarding,
      authModalVisible,
      authPromptReason,
      openAuthModal,
      closeAuthModal,
      requireAuth,
      profileSetupVisible,
      openProfileSetup,
      closeProfileSetup,
      signInWithEmail,
      signUpWithEmail,
      verifyEmailOtp,
      resendEmailOtp,
      signOut,
      refreshProfile,
      checkUsernameAvailable,
      saveProfilePreferences,
      saveShowcase,
    }),
    [
      session,
      user,
      profile,
      isSignedIn,
      isAuthLoading,
      needsOnboarding,
      authModalVisible,
      authPromptReason,
      openAuthModal,
      closeAuthModal,
      requireAuth,
      profileSetupVisible,
      openProfileSetup,
      closeProfileSetup,
      signInWithEmail,
      signUpWithEmail,
      verifyEmailOtp,
      resendEmailOtp,
      signOut,
      refreshProfile,
      checkUsernameAvailable,
      saveProfilePreferences,
      saveShowcase,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
