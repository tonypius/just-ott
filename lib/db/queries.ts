import { getSupabaseClient } from './supabase';
import type { Movie, OttAvailability, MovieSearchResult } from '@/types';

// Helper to get the supabase client lazily
function getSupabase() {
  return getSupabaseClient();
}

// Movie queries
export async function getMovieById(id: string) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('movies')
    .select(
      `
      *,
      ott_availability (
        platform,
        is_available,
        available_since,
        available_until,
        video_quality,
        audio_tracks,
        subtitle_languages
      )
    `
    )
    .eq('id', id)
    .single();

  if (error) throw error;
  return data as Movie & { ott_availability: OttAvailability[] };
}

export async function getMovieByTmdbId(tmdbId: number) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('movies')
    .select(
      `
      *,
      ott_availability (
        platform,
        is_available,
        available_since,
        video_quality
      )
    `
    )
    .eq('tmdb_id', tmdbId)
    .single();

  if (error) throw error;
  return data as Movie & { ott_availability: OttAvailability[] };
}

export async function getMovieByImdbId(imdbId: string) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('movies')
    .select(
      `
      *,
      ott_availability (
        platform,
        is_available,
        available_since,
        video_quality
      )
    `
    )
    .eq('imdb_id', imdbId)
    .single();

  if (error) throw error;
  return data as Movie & { ott_availability: OttAvailability[] };
}

export async function getMoviesByYear(year: number, limit = 20, offset = 0) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('movies')
    .select('*')
    .eq('year', year)
    .order('popularity', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) throw error;
  return data as Movie[];
}

export async function getMoviesByLanguage(language: string, limit = 20, offset = 0) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('movies')
    .select('*')
    .eq('primary_language', language)
    .order('popularity', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) throw error;
  return data as Movie[];
}

export async function getMoviesByPlatform(platform: string, limit = 20, offset = 0) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('ott_availability')
    .select('movie_id, movies(*)')
    .eq('platform', platform)
    .eq('is_available', true)
    .range(offset, offset + limit - 1);

  if (error) throw error;
  return data?.map((item: any) => item.movies).filter(Boolean) as Movie[];
}

export async function getTrendingMovies(limit = 10) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('movies')
    .select('*')
    .order('popularity', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return data as Movie[];
}

export async function getRecentlyAddedToOtt(limit = 10) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('ott_availability')
    .select('available_since, movies(*)')
    .eq('is_available', true)
    .not('available_since', 'is', null)
    .order('available_since', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return data?.map((item: any) => ({
    ...item.movies,
    available_since: item.available_since,
  })).filter(Boolean);
}

export async function getUpcomingReleases(limit = 10) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('upcoming_ott_releases')
    .select('expected_release_date, platform, movies(*)')
    .order('expected_release_date', { ascending: true })
    .limit(limit);

  if (error) throw error;
  return data;
}

// Search using Postgres full-text search (fallback if Typesense is not available)
export async function searchMovies(query: string, limit = 20) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('movies')
    .select('*')
    .or(`title.ilike.%${query}%,director.ilike.%${query}%`)
    .order('popularity', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return data as Movie[];
}
