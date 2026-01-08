import { searchMoviesInMeilisearch, createFilter } from './meilisearch';
import type { MovieSearchResult } from '@/types';

export interface SearchOptions {
  query: string;
  page?: number;
  perPage?: number;
  platforms?: string[];
  languages?: string[];
  genres?: string[];
  year?: number;
  minRating?: number;
  sortBy?: string;
}

export interface SearchResults {
  hits: Array<{
    document: MovieSearchResult;
    highlights: any[];
    text_match?: number;
  }>;
  found: number;
  page: number;
  totalPages: number;
  out_of: number;
}

// Build filter string for Meilisearch
function buildFilters(options: SearchOptions): string | undefined {
  const filterConditions: string[] = [];

  if (options.platforms && options.platforms.length > 0) {
    filterConditions.push(`platforms = ${options.platforms.join(' OR platforms = ')}`);
  }

  if (options.languages && options.languages.length > 0) {
    filterConditions.push(`primary_language = "${options.languages.join('" OR primary_language = "')}"`);
  }

  if (options.genres && options.genres.length > 0) {
    filterConditions.push(`genres = "${options.genres.join('" OR genres = "')}"`);
  }

  if (options.year) {
    filterConditions.push(`year = ${options.year}`);
  }

  if (options.minRating) {
    filterConditions.push(`rating >= ${options.minRating}`);
  }

  return filterConditions.length > 0 ? filterConditions.join(' AND ') : undefined;
}

export async function searchMovies(options: SearchOptions): Promise<SearchResults> {
  const filter = buildFilters(options);
  const offset = ((options.page || 1) - 1) * (options.perPage || 20);

  const results = await searchMoviesInMeilisearch(options.query, {
    limit: options.perPage,
    offset,
    filter,
    sort: options.sortBy,
  });

  const totalHits = results.estimatedTotalHits || results.totalHits || 0;

  return {
    hits: results.hits?.map((hit: any) => ({
      document: hit,
      highlights: [],
      text_match: undefined,
    })) || [],
    found: totalHits,
    page: options.page || 1,
    totalPages: Math.ceil(totalHits / (options.perPage || 20)),
    out_of: totalHits,
  };
}
