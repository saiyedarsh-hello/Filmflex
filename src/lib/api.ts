import { getApiBaseUrl } from '@/lib/api-url';
import { reportNetworkFailure, reportNetworkSuccess } from '@/lib/network';
import type { Media, MediaDetailsBundle, MediaFilterType, MediaType, TMDBEpisode } from '@/types/media';

export { getApiBaseUrl };

const DEFAULT_TIMEOUT_MS = 12000;

async function fetchApiJson<T>(path: string, externalSignal?: AbortSignal): Promise<T> {
  const baseUrl = getApiBaseUrl();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timeout);
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  let isHttpError = false;

  try {
    const response = await fetch(`${baseUrl}${path}`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    reportNetworkSuccess();

    if (!response.ok) {
      isHttpError = true;
      throw new Error(`HTTP ${response.status} from ${path}`);
    }

    return (await response.json()) as T;
  } catch (err) {
    if (!isHttpError && !externalSignal?.aborted) {
      reportNetworkFailure();
    }
    throw err;
  } finally {
    clearTimeout(timeout);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

export async function fetchTrendingFeed(
  type: MediaFilterType,
  category: 'trending' | 'popular' | 'recent',
  signal?: AbortSignal
): Promise<Media[]> {
  const params = new URLSearchParams({ type, category });
  const data = await fetchApiJson<{ results?: Media[] }>(
    `/api/tmdb/trending?${params.toString()}`,
    signal
  );
  return Array.isArray(data.results) ? data.results : [];
}

export async function fetchDiscoverFeed(options: {
  type: MediaFilterType;
  genre: string;
  page: number;
  signal?: AbortSignal;
}): Promise<{ results: Media[]; hasMore: boolean }> {
  const params = new URLSearchParams({
    type: options.type,
    genre: options.genre,
    page: String(options.page),
  });
  const data = await fetchApiJson<{ results?: Media[]; hasMore?: boolean }>(
    `/api/tmdb/discover?${params.toString()}`,
    options.signal
  );
  return {
    results: Array.isArray(data.results) ? data.results : [],
    hasMore: Boolean(data.hasMore),
  };
}

export async function fetchSearchMedia(
  query: string,
  type: MediaFilterType,
  signal?: AbortSignal
): Promise<Media[]> {
  const params = new URLSearchParams({
    q: query.trim(),
    type,
  });
  const data = await fetchApiJson<{ results?: Media[] }>(
    `/api/tmdb/search?${params.toString()}`,
    signal
  );
  return Array.isArray(data.results) ? data.results : [];
}

export async function fetchMediaDetails(
  type: MediaType,
  id: string,
  signal?: AbortSignal
): Promise<MediaDetailsBundle> {
  return fetchApiJson<MediaDetailsBundle>(`/api/tmdb/${type}/${encodeURIComponent(id)}`, signal);
}

export async function fetchSeasonEpisodes(
  id: string,
  seasonNumber: number,
  signal?: AbortSignal
): Promise<TMDBEpisode[]> {
  const data = await fetchApiJson<{ episodes?: TMDBEpisode[] }>(
    `/api/tmdb/tv/${encodeURIComponent(id)}/season/${seasonNumber}`,
    signal
  );
  return Array.isArray(data.episodes) ? data.episodes : [];
}
