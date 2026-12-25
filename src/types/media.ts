export type MediaType = 'movie' | 'tv';
export type MediaFilterType = 'all' | MediaType;
export type TrackingStatus = 'watched' | 'watching' | 'watchlist';

export interface EnrichedRatings {
  tmdb?: number | null;
  imdb?: { score: number; votes?: string } | null;
  rotten_tomatoes?: number | null;
  metacritic?: number | null;
  letterboxd?: number | null;
  rated?: string | null;
  awards?: string | null;
  director?: string | null;
  poster?: string | null;
}

export interface Media {
  id: string; // e.g. "movie_550", "tv_1399", "tvmaze_82", "wd_Q123"
  tmdb_id: number;
  tvmaze_id?: number;
  wikidata_id?: string;
  imdb_id?: string;
  media_type: MediaType;
  title: string;
  original_title?: string;
  poster_path?: string;
  backdrop_path?: string;
  overview?: string;
  release_date?: string;
  genres: string[];
  vote_average?: number;
  vote_count?: number;
  runtime?: number;
  network?: string;
  status?: string;
  number_of_seasons?: number;
  number_of_episodes?: number;
  ratings?: EnrichedRatings;
}

export interface TMDBCastMember {
  id: number;
  name: string;
  character: string;
  profile_path: string | null;
  order: number;
}

export interface TMDBSeasonSummary {
  id: number;
  season_number: number;
  name: string;
  episode_count: number;
  air_date?: string | null;
  poster_path?: string | null;
  overview?: string;
}

export interface TMDBEpisode {
  id: number;
  season_number: number;
  episode_number: number;
  name: string;
  overview: string;
  air_date?: string | null;
  runtime?: number | null;
  still_path?: string | null;
  vote_average?: number;
}

export interface TMDBCrewMember {
  id: number;
  name: string;
  job: string;
  department?: string;
}

export interface TMDBVideo {
  id?: string;
  key: string;
  site: string;
  type: string;
  name?: string;
  official?: boolean;
}

export interface MediaDetailsBundle {
  media: Media;
  item?: {
    credits?: {
      cast?: TMDBCastMember[];
      crew?: TMDBCrewMember[];
    };
    videos?: {
      results?: TMDBVideo[];
    };
  };
  ratings: EnrichedRatings;
  seasons: TMDBSeasonSummary[];
  episodesBySeason: Record<number, TMDBEpisode[]>;
  network?: string;
  showStatus?: string;
  dataSources?: string[];
}

export interface UserMediaEntry {
  mediaId: string;
  status: TrackingStatus;
  /** Stored on 1.0 .. 10.0 scale (0.5 .. 5.0 stars * 2) */
  rating: number | null;
  isFavorite: boolean;
  rewatchCount: number;
  updatedAt: string;
  media: Media;
}

export interface CustomList {
  id: string;
  name: string;
  items: Media[];
  createdAt: string;
}
