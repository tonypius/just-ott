// Transform functions to normalize data from APIs to our database schema

import type {
  Movie,
  OttAvailability,
  TMDBMovie,
  TMDBCast,
  CastMember,
  CrewMember,
  LanguageCode,
  ContentType,
  OttPlatformKey,
} from '@/types';
import { TMDB_IMAGE_BASE } from '@/lib/utils/constants';
import { getPosterUrl, getBackdropUrl, getProfileUrl } from './tmdb';

// Genre name mapping (TMDB uses numeric IDs, we want string names)
export function normalizeGenres(genres: Array<{ id: number; name: string }>): string[] {
  return genres.map(g => g.name).filter(Boolean);
}

// Language code mapping (TMDB ISO 639-1 to our codes)
const TMDB_LANGUAGE_MAP: Record<string, LanguageCode> = {
  'hi': 'hi',
  'ta': 'ta',
  'te': 'te',
  'ml': 'ml',
  'kn': 'kn',
  'en': 'en',
  'pa': 'pa',
  'mr': 'mr',
  'gu': 'gu',
  'bn': 'bn',
};

export function normalizeLanguageCode(tmdbLanguage: string): LanguageCode {
  return TMDB_LANGUAGE_MAP[tmdbLanguage] || 'en';
}

// Convert TMDB movie to our Movie schema
export function transformTMDBMovie(
  tmdbMovie: TMDBMovie,
  tmdbCast?: TMDBCast
): Omit<Movie, 'id' | 'created_at' | 'updated_at' | 'last_checked_at'> {
  // Extract director from crew
  const director = tmdbCast?.crew
    .find(c => c.job === 'Director' && c.department === 'Directing')
    ?.name || null;

  // Transform cast
  const cast: CastMember[] = (tmdbCast?.cast || [])
    .slice(0, 20) // Limit to top 20 cast members
    .map(c => ({
      name: c.name,
      character: c.character,
      profile_path: getProfileUrl(c.profile_path),
      order: c.order,
    }));

  // Transform key crew members
  const keyCrew = (tmdbCast?.crew || [])
    .filter(c => ['Director', 'Writer', 'Producer', 'Screenplay'].includes(c.job))
    .slice(0, 10)
    .map(c => ({
      name: c.name,
      job: c.job,
      department: c.department,
      profile_path: getProfileUrl(c.profile_path),
    }));

  // Determine primary language from original_language
  const primaryLanguage = normalizeLanguageCode(tmdbMovie.original_language);

  // Determine content type
  const contentType: ContentType = 'movie'; // For now, we only handle movies

  return {
    tmdb_id: tmdbMovie.id,
    imdb_id: tmdbMovie.imdb_id || null,
    title: tmdbMovie.title,
    original_title: tmdbMovie.original_title,
    year: new Date(tmdbMovie.release_date).getFullYear(),
    release_date: tmdbMovie.release_date || null,
    content_type: contentType,
    plot: tmdbMovie.overview || null,
    runtime: tmdbMovie.runtime || null,
    genres: normalizeGenres(tmdbMovie.genres),
    poster_url: getPosterUrl(tmdbMovie.poster_path),
    backdrop_url: getBackdropUrl(tmdbMovie.backdrop_path),
    trailer_url: null, // Could be fetched from TMDB videos endpoint
    rating: tmdbMovie.vote_average,
    vote_count: tmdbMovie.vote_count,
    popularity: tmdbMovie.popularity,
    primary_language: primaryLanguage,
    languages: [primaryLanguage], // Could be expanded from spoken_languages
    cast: cast,
    crew: keyCrew,
    director: director,
  };
}

// Create OTT availability records
export function createOttAvailabilityRecords(
  movieId: string,
  platforms: OttPlatformKey[],
  availableSince?: Date
): Omit<OttAvailability, 'id' | 'last_checked_at'>[] {
  return platforms.map(platform => ({
    movie_id: movieId,
    platform: platform,
    is_available: true,
    available_since: availableSince ? availableSince.toISOString().split('T')[0] : null,
    available_until: null,
    added_to_platform_at: availableSince ? availableSince.toISOString() : null,
    video_quality: [], // Could be enhanced with quality info
    audio_tracks: [],
    subtitle_languages: [],
  }));
}

// Extract year from release date string
export function extractYear(releaseDate: string | null | undefined): number {
  if (!releaseDate) return new Date().getFullYear();
  return new Date(releaseDate).getFullYear();
}

// Determine if content is recent (within last 2 years)
export function isRecentContent(year: number): boolean {
  const currentYear = new Date().getFullYear();
  return year >= currentYear - 2;
}

// Calculate popularity score (for trending/ranking)
export function calculatePopularityScore(
  tmdbPopularity: number,
  voteCount: number,
  rating: number,
  year: number
): number {
  // Weighted score favoring recent, highly-rated, popular content
  const recencyBonus = isRecentContent(year) ? 1.5 : 1;
  const ratingBonus = rating > 7 ? 1.2 : 1;
  const voteBonus = voteCount > 1000 ? 1.1 : 1;

  return tmdbPopularity * recencyBonus * ratingBonus * voteBonus;
}

// Validate movie data before insertion
export function validateMovieData(movie: Partial<Movie>): boolean {
  if (!movie.title || movie.title.trim().length === 0) {
    console.error('Movie validation failed: missing title');
    return false;
  }

  if (!movie.year || movie.year < 1900 || movie.year > 2100) {
    console.error(`Movie validation failed: invalid year ${movie.year}`);
    return false;
  }

  if (!movie.primary_language) {
    console.error('Movie validation failed: missing primary language');
    return false;
  }

  return true;
}

// Clean and normalize text fields
export function cleanText(text: string | null | undefined): string | null {
  if (!text) return null;
  return text.trim().replace(/\s+/g, ' ') || null;
}
