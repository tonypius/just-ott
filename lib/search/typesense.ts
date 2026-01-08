import Typesense, { Client } from 'typesense';
import type { Movie, MovieSearchResult, OttPlatformKey } from '@/types';

// Typesense collection schema
export const TYPESENSE_COLLECTION = 'movies';

// Typesense schema definition
export const TYPESENSE_SCHEMA = {
  name: TYPESENSE_COLLECTION,
  fields: [
    { name: 'id', type: 'string' as const },
    { name: 'tmdb_id', type: 'int64' as const },
    { name: 'title', type: 'string' as const, sort: false },
    { name: 'year', type: 'int32' as const, facet: true },
    { name: 'director', type: 'string[]' as const, facet: true, optional: true },
    { name: 'genres', type: 'string[]' as const, facet: true, optional: true },
    { name: 'primary_language', type: 'string' as const, facet: true },
    { name: 'rating', type: 'float' as const, facet: true, optional: true },
    { name: 'popularity', type: 'float' as const, sort: true },
    { name: 'poster_url', type: 'string' as const, optional: true },
    { name: 'platforms', type: 'string[]' as const, facet: true },
    { name: 'content_type', type: 'string' as const, facet: true },
  ],
  default_sorting_field: 'popularity',
};

let client: Client | null = null;

export function getTypesenseClient(): Client {
  if (client) return client;

  const nodes = process.env.TYPESENSE_NODES
    ? JSON.parse(process.env.TYPESENSE_NODES)
    : [
        {
          host: process.env.TYPESENSE_HOST || 'localhost',
          port: process.env.TYPESENSE_PORT || '8108',
          protocol: process.env.TYPESENSE_PROTOCOL || 'http',
        },
      ];

  const apiKey = process.env.TYPESENSE_API_KEY || 'xyz';

  client = new Client({
    nodes,
    apiKey,
    connectionTimeoutSeconds: 2,
  });

  return client;
}

// Initialize Typesense collection
export async function initializeTypesenseCollection() {
  const typesense = getTypesenseClient();

  try {
    // Check if collection exists
    await typesense.collections(TYPESENSE_COLLECTION).retrieve();
    console.log('Typesense collection already exists');
  } catch (error: any) {
    if (error.httpStatus === 404) {
      // Collection doesn't exist, create it
      await typesense.collections().create(TYPESENSE_SCHEMA);
      console.log('Typesense collection created');
    } else {
      console.error('Error checking Typesense collection:', error);
      throw error;
    }
  }
}

// Convert movie from database to Typesense document
export function movieToTypesenseDoc(
  movie: Movie,
  platforms: OttPlatformKey[]
): Record<string, any> {
  return {
    id: movie.id,
    tmdb_id: movie.tmdb_id,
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

// Search movies
export async function searchMoviesInTypesense(
  query: string,
  options: {
    page?: number;
    perPage?: number;
    filterBy?: string;
    sortBy?: string;
    queryBy?: string;
  } = {}
) {
  const typesense = getTypesenseClient();
  const { page = 1, perPage = 20, filterBy, sortBy, queryBy = 'title,director' } = options;

  const searchParams: any = {
    q: query,
    query_by: queryBy,
    page,
    per_page: perPage,
  };

  if (filterBy) {
    searchParams.filter_by = filterBy;
  }

  if (sortBy) {
    searchParams.sort_by = sortBy;
  }

  const results = await typesense
    .collections(TYPESENSE_COLLECTION)
    .documents()
    .search(searchParams);

  return results;
}

// Index a single movie
export async function indexMovie(movie: Movie, platforms: OttPlatformKey[]) {
  const typesense = getTypesenseClient();
  const doc = movieToTypesenseDoc(movie, platforms);

  await typesense
    .collections(TYPESENSE_COLLECTION)
    .documents()
    .upsert(doc);

  return doc;
}

// Bulk index movies
export async function indexMovies(moviesWithPlatforms: Array<{ movie: Movie; platforms: OttPlatformKey[] }>) {
  const typesense = getTypesenseClient();
  const docs = moviesWithPlatforms.map(({ movie, platforms }) =>
    movieToTypesenseDoc(movie, platforms)
  );

  // Import in batches of 100
  const batchSize = 100;
  for (let i = 0; i < docs.length; i += batchSize) {
    const batch = docs.slice(i, i + batchSize);
    await typesense
      .collections(TYPESENSE_COLLECTION)
      .documents()
      .import(batch);
    console.log(`Indexed ${i + batch.length} / ${docs.length} movies`);
  }

  console.log(`Indexed ${docs.length} movies total`);
}

// Delete a movie from index
export async function deleteMovieFromIndex(movieId: string) {
  const typesense = getTypesenseClient();

  await typesense
    .collections(TYPESENSE_COLLECTION)
    .documents(movieId)
    .delete();
}
