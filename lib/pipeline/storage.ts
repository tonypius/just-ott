// Storage functions for saving data to Supabase

import { getSupabaseAdmin } from '@/lib/db/supabase';
import type { Movie, OttAvailability, OttPlatformKey } from '@/types';
import { transformTMDBMovie, createOttAvailabilityRecords, validateMovieData } from './transform';

const supabase = getSupabaseAdmin();

// Upsert a movie (insert or update)
export async function upsertMovie(
  movieData: Omit<Movie, 'id' | 'created_at' | 'updated_at' | 'last_checked_at'>
): Promise<{ movie: Movie; isNew: boolean }> {
  // Validate data
  if (!validateMovieData(movieData)) {
    throw new Error(`Invalid movie data for: ${movieData.title}`);
  }

  // Check if movie already exists
  const { data: existing } = await supabase
    .from('movies')
    .select('id')
    .eq('tmdb_id', movieData.tmdb_id)
    .maybeSingle();

  let movie: Movie;
  let isNew = false;

  if (existing) {
    // Update existing movie
    const { data, error } = await supabase
      .from('movies')
      .update({
        ...movieData,
        updated_at: new Date().toISOString(),
      })
      .eq('id', existing.id)
      .select()
      .single();

    if (error) throw error;
    movie = data;
  } else {
    // Insert new movie
    const { data, error } = await supabase
      .from('movies')
      .insert({
        ...movieData,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (error) throw error;
    movie = data;
    isNew = true;
  }

  return { movie, isNew };
}

// Upsert OTT availability for a movie
export async function upsertOttAvailability(
  movieId: string,
  platforms: OttPlatformKey[],
  availableSince?: Date
): Promise<OttAvailability[]> {
  // First, mark all existing availability as unavailable
  await supabase
    .from('ott_availability')
    .update({ is_available: false })
    .eq('movie_id', movieId);

  // Then, upsert new availability records
  const records = createOttAvailabilityRecords(movieId, platforms, availableSince);

  const results: OttAvailability[] = [];

  for (const record of records) {
    const { data, error } = await supabase
      .from('ott_availability')
      .upsert({
        ...record,
        is_available: true,
        last_checked_at: new Date().toISOString(),
      }, {
        onConflict: 'movie_id,platform',
      })
      .select()
      .single();

    if (!error && data) {
      results.push(data);
    }
  }

  return results;
}

// Save a complete movie with OTT availability
export async function saveMovieWithAvailability(
  movieData: Omit<Movie, 'id' | 'created_at' | 'updated_at' | 'last_checked_at'>,
  platforms: OttPlatformKey[] = []
): Promise<{ movie: Movie; isNew: boolean }> {
  // Save movie
  const { movie, isNew } = await upsertMovie(movieData);

  // Save OTT availability
  if (platforms.length > 0) {
    await upsertOttAvailability(movie.id, platforms);

    // Update last_checked_at on movie
    await supabase
      .from('movies')
      .update({ last_checked_at: new Date().toISOString() })
      .eq('id', movie.id);
  }

  return { movie, isNew };
}

// Record availability change in history
export async function recordAvailabilityHistory(
  movieId: string,
  platform: OttPlatformKey,
  eventType: 'added' | 'removed'
): Promise<void> {
  await supabase
    .from('ott_availability_history')
    .insert({
      movie_id: movieId,
      platform: platform,
      event_type: eventType,
      event_date: new Date().toISOString().split('T')[0],
      recorded_at: new Date().toISOString(),
    });
}

// Batch save movies
export async function batchSaveMovies(
  movies: Array<{
    movieData: Omit<Movie, 'id' | 'created_at' | 'updated_at' | 'last_checked_at'>;
    platforms: OttPlatformKey[];
  }>,
  batchSize: number = 100
): Promise<{ success: number; failed: number; errors: string[] }> {
  let success = 0;
  let failed = 0;
  const errors: string[] = [];

  for (let i = 0; i < movies.length; i += batchSize) {
    const batch = movies.slice(i, i + batchSize);

    for (const { movieData, platforms } of batch) {
      try {
        await saveMovieWithAvailability(movieData, platforms);
        success++;
      } catch (error: any) {
        failed++;
        errors.push(`${movieData.title}: ${error.message}`);
        console.error(`Failed to save movie: ${movieData.title}`, error);
      }
    }

    console.log(`Batch ${i / batchSize + 1} complete: ${success} saved, ${failed} failed`);
  }

  return { success, failed, errors };
}

// Get all movies that need OTT availability check
export async function getMoviesNeedingCheck(daysSinceLastCheck = 7): Promise<Movie[]> {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - daysSinceLastCheck);

  const { data, error } = await supabase
    .from('movies')
    .select('*')
    .or(`last_checked_at.is.null,last_checked_at.lt.${cutoffDate.toISOString()}`)
    .order('popularity', { ascending: false })
    .limit(1000);

  if (error) throw error;
  return data || [];
}

// Delete a movie and all related data
export async function deleteMovie(movieId: string): Promise<void> {
  await supabase
    .from('movies')
    .delete()
    .eq('id', movieId);
}

// Get statistics
export async function getDatabaseStats(): Promise<{
  totalMovies: number;
  moviesWithAvailability: number;
  platformBreakdown: Record<string, number>;
  languageBreakdown: Record<string, number>;
}> {
  // Total movies
  const { count: totalMovies } = await supabase
    .from('movies')
    .select('*', { count: 'exact', head: true });

  // Movies with OTT availability
  const { count: moviesWithAvailability } = await supabase
    .from('ott_availability')
    .select('*', { count: 'exact', head: true })
    .eq('is_available', true);

  // Platform breakdown
  const { data: platformData } = await supabase
    .from('ott_availability')
    .select('platform')
    .eq('is_available', true);

  const platformBreakdown: Record<string, number> = {};
  for (const row of platformData || []) {
    platformBreakdown[row.platform] = (platformBreakdown[row.platform] || 0) + 1;
  }

  // Language breakdown
  const { data: languageData } = await supabase
    .from('movies')
    .select('primary_language');

  const languageBreakdown: Record<string, number> = {};
  for (const row of languageData || []) {
    languageBreakdown[row.primary_language] = (languageBreakdown[row.primary_language] || 0) + 1;
  }

  return {
    totalMovies: totalMovies || 0,
    moviesWithAvailability: moviesWithAvailability || 0,
    platformBreakdown,
    languageBreakdown,
  };
}
