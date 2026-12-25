import { useRouter, type Href } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppAlert } from '@/components/AppAlertModal';
import { BackArrowIcon } from '@/components/Icons';
import { ProfileSettingsModal } from '@/components/ProfileSettingsModal';
import { ProfileShowcaseView } from '@/components/ProfileShowcaseView';
import { ShowcasePickerModal } from '@/components/ShowcasePickerModal';
import { SignInGateCard } from '@/components/SignInGateCard';
import { Palette } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useCinePulse } from '@/context/CinePulseContext';
import { fetchFriendsAndRecommendations } from '@/lib/friends-api';
import { parseShowcaseItems } from '@/lib/showcase';
import type { UserProfile } from '@/types/social';

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, profile, isSignedIn, openProfileSetup, signOut } = useAuth();
  const { entries } = useCinePulse();

  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [pendingRequestsCount, setPendingRequestsCount] = useState(0);
  const [showcasePickerOpen, setShowcasePickerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    if (!user?.id) {
      setFollowersCount(0);
      setFollowingCount(0);
      setPendingRequestsCount(0);
      return;
    }

    let active = true;
    fetchFriendsAndRecommendations(user.id).then((data) => {
      if (!active) return;
      setFollowersCount(data.followersCount ?? 0);
      setFollowingCount(data.followingCount ?? 0);
      setPendingRequestsCount(data.incomingRequests.length);
    });

    return () => {
      active = false;
    };
  }, [user?.id]);

  const fallbackProfile: UserProfile = useMemo(
    () =>
      profile ?? {
        id: user?.id || 'me',
        username: null,
        display_name: user?.email?.split('@')[0] || 'CinePulse Member',
        bio: '',
        avatar_url: null,
        favorite_genres: [],
        favorite_media_ids: [],
        is_public: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    [profile, user?.email, user?.id]
  );

  const initialShowcase = useMemo(
    () => parseShowcaseItems(fallbackProfile.favorite_media_ids, entries),
    [entries, fallbackProfile.favorite_media_ids]
  );

  const handleConfirmSignOut = () => {
    AppAlert.alert('Sign Out?', 'Your logs stay safely backed up in your account.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: () => {
          signOut();
        },
      },
    ]);
  };

  if (!isSignedIn) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <View style={styles.topBar}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={10}
            style={({ pressed }) => [styles.backPill, pressed && { opacity: 0.78 }]}
          >
            <BackArrowIcon size={16} color={Palette.glassInk} />
            <Text selectable={false} style={styles.backText}>
              Back
            </Text>
          </Pressable>
        </View>
        <View style={styles.gateBody}>
          <SignInGateCard
            title="Your CinePulse Profile"
            subtitle="Sign in or create an account to build your showcase, customize movie preferences, and connect with friends."
            reason="Sign in to view and customize your profile."
          />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ProfileShowcaseView
        profile={fallbackProfile}
        entries={entries}
        followersCount={followersCount}
        followingCount={followingCount}
        isSelf
        canViewContent
        pendingRequestsCount={pendingRequestsCount}
        onBack={() => router.back()}
        onEditProfile={openProfileSetup}
        onOpenFriends={() => router.push('/friends' as Href)}
        onOpenShowcasePicker={() => setShowcasePickerOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <ShowcasePickerModal
        visible={showcasePickerOpen}
        initialSelected={initialShowcase}
        onClose={() => setShowcasePickerOpen(false)}
      />

      <ProfileSettingsModal
        visible={settingsOpen}
        email={user?.email}
        isPublic={fallbackProfile.is_public}
        pendingRequestsCount={pendingRequestsCount}
        onClose={() => setSettingsOpen(false)}
        onEditProfile={openProfileSetup}
        onEditShowcase={() => setShowcasePickerOpen(true)}
        onOpenFriends={() => router.push('/friends' as Href)}
        onSignOut={handleConfirmSignOut}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.canvas,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
  },
  backPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    height: 36,
    borderRadius: 999,
    backgroundColor: Palette.glassBg,
    experimental_backgroundImage: Palette.glassGradient,
    borderWidth: 1,
    borderColor: Palette.glassBorder,
  },
  backText: {
    color: Palette.glassInk,
    fontSize: 13,
    fontWeight: '700',
  },
  gateBody: {
    padding: 16,
    marginTop: 8,
  },
});
