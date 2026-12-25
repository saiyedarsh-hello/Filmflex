import type { Media, UserMediaEntry } from '@/types/media';

export const MAX_SHOWCASE_MOVIES = 5;

export function serializeShowcaseMedia(media: Media): string {
  return JSON.stringify({
    id: media.id,
    tmdb_id: media.tmdb_id,
    media_type: 'movie',
    title: media.title,
    poster_path: media.poster_path,
    backdrop_path: media.backdrop_path,
    release_date: media.release_date,
    genres: Array.isArray(media.genres) ? media.genres.slice(0, 2) : [],
    vote_average: media.vote_average,
  });
}

export function parseShowcaseItems(
  rawList: string[] | null | undefined,
  fallbackEntries?: UserMediaEntry[]
): Media[] {
  if (!Array.isArray(rawList) || rawList.length === 0) return [];

  const result: Media[] = [];
  const seen = new Set<string>();

  for (const raw of rawList) {
    if (!raw || typeof raw !== 'string') continue;

    let parsed: Media | null = null;
    if (raw.startsWith('{')) {
      try {
        const obj = JSON.parse(raw) as Partial<Media>;
        if (obj.id && obj.title) {
          parsed = {
            id: obj.id,
            tmdb_id: typeof obj.tmdb_id === 'number' ? obj.tmdb_id : 0,
            media_type: obj.media_type === 'tv' ? 'tv' : 'movie',
            title: obj.title,
            poster_path: obj.poster_path ?? undefined,
            backdrop_path: obj.backdrop_path ?? undefined,
            release_date: obj.release_date,
            genres: Array.isArray(obj.genres) ? obj.genres : [],
            vote_average: obj.vote_average,
          };
        }
      } catch {
        parsed = null;
      }
    } else if (fallbackEntries) {
      const match = fallbackEntries.find((e) => e.mediaId === raw);
      if (match) parsed = match.media;
    }

    if (parsed && !seen.has(parsed.id)) {
      seen.add(parsed.id);
      result.push(parsed);
    }

    if (result.length >= MAX_SHOWCASE_MOVIES) break;
  }

  return result;
}
