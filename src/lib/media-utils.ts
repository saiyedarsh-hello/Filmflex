import type { Media, MediaType } from '@/types/media';

const TMDB_IMG_PREFIX_RE = /^(https?:\/\/image\.tmdb\.org\/t\/p\/)(?:w\d+|original)(\/.+)$/;

export type TMDBImageSize = 'w185' | 'w342' | 'w500' | 'w780';

/**
 * Rewrites TMDB image URLs (or relative paths) to a mobile-friendly size
 * so low-resource devices avoid decoding oversized artwork.
 */
export function resolveImageUrl(
  path: string | null | undefined,
  size: TMDBImageSize = 'w342'
): string | null {
  if (!path) return null;
  const match = path.match(TMDB_IMG_PREFIX_RE);
  if (match) {
    return `${match[1]}${size}${match[2]}`;
  }
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }
  return `https://image.tmdb.org/t/p/${size}${path.startsWith('/') ? path : `/${path}`}`;
}

/**
 * Returns the route slug expected by Next.js `/api/tmdb/[type]/[id]`:
 * numeric TMDB id, `tvmaze-<id>`, or `wd-<QID>`.
 */
export function getMediaRouteId(
  media: Pick<Media, 'id' | 'tmdb_id' | 'tvmaze_id' | 'wikidata_id'>
): string {
  if (media.id?.startsWith('wd_') && media.wikidata_id) {
    return `wd-${media.wikidata_id}`;
  }
  if (media.id?.startsWith('tvmaze_') && media.tvmaze_id) {
    return `tvmaze-${media.tvmaze_id}`;
  }
  if (media.tmdb_id && media.tmdb_id > 0) {
    return String(media.tmdb_id);
  }
  if (media.tvmaze_id) {
    return `tvmaze-${media.tvmaze_id}`;
  }
  if (media.wikidata_id) {
    return `wd-${media.wikidata_id}`;
  }
  return media.id.replace(/^(movie|tv)_/, '');
}

export function getMediaRouteTarget(
  media: Pick<Media, 'id' | 'media_type' | 'tmdb_id' | 'tvmaze_id' | 'wikidata_id'>
): { pathname: '/movie/[id]' | '/tv/[id]'; params: { id: string } } {
  const id = getMediaRouteId(media);
  const type: MediaType = media.media_type === 'tv' ? 'tv' : 'movie';
  return {
    pathname: type === 'tv' ? '/tv/[id]' : '/movie/[id]',
    params: { id },
  };
}

export function getMediaYear(releaseDate?: string | null): string {
  if (!releaseDate) return '';
  return releaseDate.slice(0, 4);
}
