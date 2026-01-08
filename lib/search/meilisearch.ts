/**
 * Meilisearch Client
 * Fast, open-source search engine
 */

import { Meilisearch, Index } from 'meilisearch';
import type { Movie, MovieSearchResult, OttPlatformKey } from '@/types';

// Meilisearch index name
export const MEILISEARCH_INDEX = 'movies';

// Meilisearch settings for the movies index
export const MEILISEARCH_SETTINGS = {
  searchableAttributes: ['title', 'director'],
  filterableAttributes: ['year', 'platforms', 'primary_language', 'genres', 'content_type'],
  sortableAttributes: ['year', 'popularity', 'rating'],
  rankingRules: [
    'words',
    'typo',
    'proximity',
    'attribute',
    'sort',
    'exactness',
    'popularity:desc',
  ],
  displayedAttributes: [
    'id',
    'title',
    'year',
    'director',
    'genres',
    'primary_language',
    'rating',
    'popularity',
    'poster_url',
    'platforms',
    'content_type',
  ],
  stopwords: [
    'the',
    'a',
    'an',
    'and',
    'or',
    'but',
    'in',
    'on',
    'at',
    'to',
    'for',
    'of',
    'with',
    'by',
  ],
  typoTolerance: {
    enabled: true,
    minWordSizeForTypos: {
      oneTypo: 4,
      twoTypos: 8,
    },
  },
};

// Document structure for Meilisearch
export interface MeilisearchMovieDocument {
  id: string;
  title: string;
  year: number;
  director?: string[];
  genres?: string[];
  primary_language: string;
  rating?: number;
  popularity?: number;
  poster_url?: string;
  platforms: string[];
  content_type: string;
}

let client: Meilisearch | null = null;
let index: Index<MeilisearchMovieDocument> | null = null;

/**
 * Get the Meilisearch client (lazy initialization)
 */
export function getMeilisearchClient(): Meilisearch {
  if (client) return client;

  const host = process.env.MEILISEARCH_HOST || 'http://localhost:7700';
  const apiKey = process.env.MEILISEARCH_MASTER_KEY || '';

  client = new Meilisearch({
    host,
    apiKey,
  });

  return client;
}

/**
 * Get the movies index
 */
export function getMoviesIndex(): Index<MeilisearchMovieDocument> {
  if (index) return index;

  const meilisearch = getMeilisearchClient();
  index = meilisearch.index(MEILISEARCH_INDEX);

  return index;
}

/**
 * Initialize Meilisearch index with settings
 */
export async function initializeMeilisearchIndex() {
  const idx = getMoviesIndex();

  try {
    // Update index settings
    await idx.updateSettings(MEILISEARCH_SETTINGS);
    console.log('Meilisearch index settings updated');
  } catch (error) {
    console.error('Error updating Meilisearch settings:', error);
    // Don't throw - the index might not exist yet, which is fine
  }
}

/**
 * Convert movie from database to Meilisearch document
 */
export function movieToMeilisearchDoc(
  movie: Movie,
  platforms: OttPlatformKey[]
): MeilisearchMovieDocument {
  return {
    id: movie.id,
    title: movie.title,
    year: movie.year,
    director: movie.director ? [movie.director] : [],
    genres: movie.genres || [],
    primary_language: movie.primary_language,
    rating: movie.rating || 0,
    popularity: movie.popularity || 0,
    poster_url: movie.poster_url,
    platforms: platforms,
    content_type: movie.content_type,
  };
}

/**
 * Search movies in Meilisearch
 */
export async function searchMoviesInMeilisearch(
  query: string,
  options: {
    limit?: number;
    offset?: number;
    filter?: string;
    sort?: string;
  } = {}
) {
  const idx = getMoviesIndex();
  const { limit = 20, offset = 0, filter, sort } = options;

  const searchParams: any = {
    limit,
    offset,
  };

  if (filter) {
    searchParams.filter = filter;
  }

  if (sort) {
    searchParams.sort = [sort];
  }

  const results = await idx.search(query, searchParams);

  return {
    hits: results.hits,
    totalHits: results.totalHits,
    estimatedTotalHits: results.estimatedTotalHits,
    page: results.page,
    hitsPerPage: results.hitsPerPage,
  };
}

/**
 * Index a single movie in Meilisearch
 */
export async function indexMovie(movie: Movie, platforms: OttPlatformKey[]) {
  const idx = getMoviesIndex();
  const doc = movieToMeilisearchDoc(movie, platforms);

  await idx.addDocuments([doc]);

  return doc;
}

/**
 * Bulk index movies in Meilisearch
 */
export async function indexMovies(moviesWithPlatforms: Array<{ movie: Movie; platforms: OttPlatformKey[] }>) {
  const idx = getMoviesIndex();
  const docs = moviesWithPlatforms.map(({ movie, platforms }) =>
    movieToMeilisearchDoc(movie, platforms)
  );

  // Meilisearch handles bulk imports efficiently
  const batchSize = 1000;
  for (let i = 0; i < docs.length; i += batchSize) {
    const batch = docs.slice(i, i + batchSize);
    await idx.addDocuments(batch);
    console.log(`Indexed ${Math.min(i + batchSize, docs.length)} / ${docs.length} movies`);
  }

  console.log(`Indexed ${docs.length} movies total`);
}

/**
 * Delete a movie from the index
 */
export async function deleteMovieFromIndex(movieId: string) {
  const idx = getMoviesIndex();
  await idx.deleteDocument(movieId);
}

/**
 * Get index stats
 */
export async function getIndexStats() {
  const idx = getMoviesIndex();
  return await idx.getStats();
}

/**
 * Create a search filter string for Meilisearch
 */
export function createFilter(filters: {
  year?: number;
  yearRange?: [number, number];
  platforms?: OttPlatformKey[];
  primary_language?: string;
  genres?: string[];
}): string {
  const conditions: string[] = [];

  if (filters.year) {
    conditions.push(`year = ${filters.year}`);
  }

  if (filters.yearRange) {
    const [min, max] = filters.yearRange;
    conditions.push(`year >= ${min} AND year <= ${max}`);
  }

  if (filters.platforms && filters.platforms.length > 0) {
    conditions.push(`platforms = ${filters.platforms.join(' OR platforms = ')}`);
  }

  if (filters.primary_language) {
    conditions.push(`primary_language = "${filters.primary_language}"`);
  }

  if (filters.genres && filters.genres.length > 0) {
    conditions.push(`genres = ${filters.genres.join(' OR genres = ')}`);
  }

  return conditions.join(' AND ');
}
