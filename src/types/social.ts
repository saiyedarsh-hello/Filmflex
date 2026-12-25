import type { Media, MediaType, TrackingStatus } from '@/types/media';

export type FollowStatus = 'pending' | 'accepted';

export interface UserProfile {
  id: string;
  username: string | null;
  display_name: string | null;
  bio: string;
  avatar_url: string | null;
  favorite_genres: string[];
  favorite_media_ids: string[];
  is_public: boolean;
  created_at: string;
  updated_at: string;
}

export interface FollowRequestItem {
  follower_id: string;
  following_id: string;
  status: FollowStatus;
  created_at: string;
  profile: UserProfile;
}

export interface FriendActivityItem {
  id: string;
  user_id: string;
  media_id: string;
  media_type: MediaType;
  status: TrackingStatus;
  rating: number | null;
  is_favorite: boolean;
  rewatch_count: number;
  media_snapshot: Partial<Media>;
  updated_at: string;
  profile: Pick<UserProfile, 'id' | 'username' | 'display_name' | 'avatar_url'>;
}

export interface RecommendationMessage {
  id: string;
  sender_id: string;
  recipient_id: string;
  media_id: string;
  media_type: MediaType;
  media_snapshot: Partial<Media>;
  message: string;
  created_at: string;
}

export interface FriendMediaRatingItem {
  user_id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  rating: number | null;
  is_favorite: boolean;
  status: TrackingStatus;
  updated_at: string;
}
