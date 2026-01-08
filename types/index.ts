// Database types matching Supabase schema
export interface Movie {
  id: string;
  tmdb_id: number;
  imdb_id: string | null;
  title: string;
  original_title: string | null;
  year: number;
  release_date: string | null;
  content_type: ContentType;
  plot: string | null;
  runtime: number | null;
  genres: string[];
  poster_url: string | null;
  backdrop_url: string | null;
  trailer_url: string | null;
  rating: number | null;
  vote_count: number | null;
  popularity: number | null;
  primary_language: LanguageCode;
  languages: LanguageCode[];
  cast: CastMember[];
  crew: CrewMember[];
  director: string | null;
  created_at: string;
  updated_at: string;
  last_checked_at: string | null;
}

export interface OttAvailability {
  id: string;
  movie_id: string;
  platform: OttPlatformKey;
  is_available: boolean;
  available_since: string | null;
  available_until: string | null;
  added_to_platform_at: string | null;
  video_quality: string[];
  audio_tracks: LanguageCode[];
  subtitle_languages: LanguageCode[];
  last_checked_at: string;
}

export interface UpcomingOttRelease {
  id: string;
  movie_id: string;
  platform: OttPlatformKey;
  expected_release_date: string;
  announcement_date: string | null;
  source: string | null;
  created_at: string;
  updated_at: string;
}

// Types from constants
export type OttPlatformKey =
  | 'netflix'
  | 'prime_video'
  | 'disney_plus'
  | 'hotstar'
  | 'sonyliv'
  | 'zee5'
  | 'mx_player'
  | 'jiocinema'
  | 'aha_video'
  | 'manorama_max'
  | 'sun_nxt'
  | 'voot'
  | 'eros_now';

export type LanguageCode =
  | 'hi'
  | 'ta'
  | 'te'
  | 'ml'
  | 'kn'
  | 'en'
  | 'pa'
  | 'mr'
  | 'gu'
  | 'bn';

export type ContentType = 'movie' | 'tv_show' | 'documentary';

// Cast and Crew types
export interface CastMember {
  name: string;
  character: string;
  profile_path: string | null;
  order: number;
}

export interface CrewMember {
  name: string;
  job: string;
  department: string;
  profile_path: string | null;
}

// Search result types (Typesense)
export interface MovieSearchResult {
  id: string;
  title: string;
  year: number;
  poster_url: string | null;
  platforms: OttPlatformKey[];
  rating: number | null;
  director: string | null;
  genres: string[];
  primary_language: LanguageCode;
}

// API Response types
export interface TMDBMovie {
  id: number;
  imdb_id: string;
  title: string;
  original_title: string;
  release_date: string;
  overview: string;
  runtime: number;
  genres: { id: number; name: string }[];
  poster_path: string;
  backdrop_path: string;
  vote_average: number;
  vote_count: number;
  popularity: number;
  original_language: string;
  spoken_languages: { iso_639_1: string; name: string }[];
  belongs_to_collection: null | any;
  budget: number;
  revenue: number;
}

export interface TMDBCast {
  id: number;
  cast: {
    id: number;
    name: string;
    character: string;
    profile_path: string | null;
    order: number;
  }[];
  crew: {
    id: number;
    name: string;
    job: string;
    department: string;
    profile_path: string | null;
  }[];
}

export interface TMDBWatchProvider {
  id: number;
  results: {
    IN?: {
      link: string;
      flatrate?: {
        provider_id: number;
        provider_name: string;
        display_priority: number;
      }[];
      rent?: any[];
      buy?: any[];
    };
  };
}

// Pipeline types
export interface PipelineOptions {
  years?: number[];
  languages?: LanguageCode[];
  batchSize?: number;
}

export interface PipelineStats {
  moviesDiscovered: number;
  moviesProcessed: number;
  streamingInfoFetched: number;
  errors: Array<{ tmdbId: number; error: string }>;
  startTime: Date;
  endTime: Date;
}
