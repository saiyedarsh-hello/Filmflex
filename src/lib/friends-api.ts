import { backendFetch } from '@/lib/backend-auth';
import type { Media } from '@/types/media';
import type {
  FollowRequestItem,
  FollowStatus,
  FriendMediaRatingItem,
  RecommendationMessage,
  UserProfile,
} from '@/types/social';

export function buildRecommendationSnapshot(media: Media) {
  return {
    id: media.id,
    tmdb_id: media.tmdb_id,
    media_type: media.media_type,
    title: media.title,
    poster_path: media.poster_path,
    backdrop_path: media.backdrop_path,
    release_date: media.release_date,
    genres: media.genres,
    vote_average: media.vote_average,
  };
}

export async function fetchFriendsAndRecommendations(
  _userId: string,
  options?: { skipNetworkFailureReport?: boolean }
): Promise<{
  friends: UserProfile[];
  recommendations: RecommendationMessage[];
  followStatusById: Record<string, FollowStatus>;
  incomingRequests: FollowRequestItem[];
  followersCount?: number;
  followingCount?: number;
}> {
  const res = await backendFetch<{
    friends: UserProfile[];
    recommendations: RecommendationMessage[];
    followStatusById: Record<string, FollowStatus>;
    incomingRequests: FollowRequestItem[];
    followersCount?: number;
    followingCount?: number;
  }>('/api/friends', {
    skipNetworkFailureReport: options?.skipNetworkFailureReport,
  });

  if (!res.ok || !res.data) {
    return {
      friends: [],
      recommendations: [],
      followStatusById: {},
      incomingRequests: [],
      followersCount: 0,
      followingCount: 0,
    };
  }

  return res.data;
}

export async function fetchFriendRatingsForMedia(
  mediaId: string
): Promise<FriendMediaRatingItem[]> {
  if (!mediaId) return [];
  const res = await backendFetch<{ ratings?: FriendMediaRatingItem[] }>(
    `/api/friends/media-ratings?mediaId=${encodeURIComponent(mediaId)}`,
    { skipNetworkFailureReport: true }
  );
  if (!res.ok || !Array.isArray(res.data?.ratings)) {
    return [];
  }
  return res.data.ratings;
}

export async function sendMovieRecommendation(params: {
  senderId: string;
  recipientId: string;
  media: Media;
}): Promise<{ ok: boolean; record?: RecommendationMessage; error?: string }> {
  const message = `I recommended ${params.media.title}`;
  const res = await backendFetch<{ ok?: boolean; record?: RecommendationMessage }>(
    '/api/recommendations',
    {
      method: 'POST',
      body: {
        recipientId: params.recipientId,
        media_id: params.media.id,
        media_type: params.media.media_type,
        media_snapshot: buildRecommendationSnapshot(params.media),
        message,
      },
    }
  );

  if (!res.ok || !res.data?.record) {
    return { ok: false, error: res.error || 'Could not send recommendation.' };
  }

  return { ok: true, record: res.data.record };
}
