// TMDB API Client
// https://developer.themoviedb.org/docs

import type { TMDBMovie, TMDBCast, TMDBWatchProvider } from '@/types';

const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p';

// Helper to make TMDB API requests
async function tmdbFetch<T>(endpoint: string, params: Record<string, string> = {}): Promise<T> {
  const TMDB_API_KEY = process.env.TMDB_API_KEY;
  if (!TMDB_API_KEY) {
    throw new Error('TMDB_API_KEY environment variable is not set');
  }

  const url = new URL(`${TMDB_BASE_URL}${endpoint}`);
  url.searchParams.append('api_key', TMDB_API_KEY);

  Object.entries(params).forEach(([key, value]) => {
    url.searchParams.append(key, value);
  });

  const response = await fetch(url.toString(), {
    next: { revalidate: 3600 }, // Cache for 1 hour
  });

  if (!response.ok) {
    throw new Error(`TMDB API error: ${response.status} ${response.statusText}`);
  }

  return response.json();
}

// Discover movies by year and language
export async function discoverMovies(options: {
  year: number;
  language?: string;
  page?: number;
  voteCountGte?: number;
}) {
  const { year, language = 'hi', page = 1, voteCountGte = 10 } = options;

  const data = await tmdbFetch<any>('/discover/movie', {
    'primary_release_year': year.toString(),
    'with_original_language': language,
    page: page.toString(),
    'vote_count.gte': voteCountGte.toString(),
    'sort_by': 'popularity.desc',
  });

  return {
    page: data.page,
    results: data.results,
    totalPages: data.total_pages,
    totalResults: data.total_results,
  };
}

// Get all pages of discovered movies (for a given year and language)
export async function discoverAllMovies(
  year: number,
  language: string,
  maxPages: number = 50 // TMDB API limits to ~500 pages max
): Promise<number[]> {
  const tmdbIds: number[] = [];
  let page = 1;
  let totalPages = 1;

  do {
    const data = await discoverMovies({ year, language, page });
    tmdbIds.push(...data.results.map((m: any) => m.id));
    totalPages = Math.min(data.totalPages, maxPages);
    page++;

    // Rate limiting: TMDB has no official limit but be respectful
    if (page <= totalPages) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  } while (page <= totalPages);

  return tmdbIds;
}

// Get movie details
export async function getMovieDetails(tmdbId: number): Promise<TMDBMovie> {
  return tmdbFetch<TMDBMovie>(`/movie/${tmdbId}`, {
    append_to_response: 'external_ids',
  });
}

// Get movie cast and crew
export async function getMovieCast(tmdbId: number): Promise<TMDBCast> {
  return tmdbFetch<TMDBCast>(`/movie/${tmdbId}/credits`);
}

// Get watch providers (streaming availability)
export async function getWatchProviders(tmdbId: number): Promise<TMDBWatchProvider> {
  return tmdbFetch<TMDBWatchProvider>(`/movie/${tmdbId}/watch/providers`);
}

// Search for movies
export async function searchMovies(query: string, page = 1): Promise<any> {
  return tmdbFetch('/search/movie', {
    query,
    page: page.toString(),
  });
}

// Batch fetch movie details (with rate limiting)
export async function batchGetMovieDetails(tmdbIds: number[]): Promise<TMDBMovie[]> {
  const movies: TMDBMovie[] = [];
  const batchSize = 20; // Process 20 at a time

  for (let i = 0; i < tmdbIds.length; i += batchSize) {
    const batch = tmdbIds.slice(i, i + batchSize);

    const batchPromises = batch.map(async (id, index) => {
      // Stagger requests within batch to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, index * 50));
      return getMovieDetails(id);
    });

    const batchResults = await Promise.allSettled(batchPromises);

    for (const result of batchResults) {
      if (result.status === 'fulfilled') {
        movies.push(result.value);
      } else {
        console.error('Failed to fetch movie:', result.reason);
      }
    }

    // Longer delay between batches
    if (i + batchSize < tmdbIds.length) {
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }

  return movies;
}

// Batch fetch cast and crew
export async function batchGetMovieCast(tmdbIds: number[]): Promise<Map<number, TMDBCast>> {
  const castMap = new Map<number, TMDBCast>();
  const batchSize = 20;

  for (let i = 0; i < tmdbIds.length; i += batchSize) {
    const batch = tmdbIds.slice(i, i + batchSize);

    const batchPromises = batch.map(async (id, index) => {
      await new Promise(resolve => setTimeout(resolve, index * 50));
      return getMovieCast(id).then(data => ({ id, data }));
    });

    const batchResults = await Promise.allSettled(batchPromises);

    for (const result of batchResults) {
      if (result.status === 'fulfilled') {
        castMap.set(result.value.id, result.value.data);
      }
    }

    if (i + batchSize < tmdbIds.length) {
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }

  return castMap;
}

// Get image URLs
export function getPosterUrl(path: string | null, size: 'w92' | 'w154' | 'w185' | 'w342' | 'w500' | 'w780' | 'original' = 'w342') {
  if (!path) return null;
  return `${TMDB_IMAGE_BASE}/${size}${path}`;
}

export function getBackdropUrl(path: string | null, size: 'w300' | 'w780' | 'w1280' | 'original' = 'w780') {
  if (!path) return null;
  return `${TMDB_IMAGE_BASE}/${size}${path}`;
}

export function getProfileUrl(path: string | null, size: 'w45' | 'w185' | 'h632' | 'original' = 'w185') {
  if (!path) return null;
  return `${TMDB_IMAGE_BASE}/${size}${path}`;
}
