// Pipeline Orchestrator
// Runs the complete ETL pipeline: discover -> fetch -> transform -> store -> sync

import { discoverAllMovies, getMovieDetails, getMovieCast, getWatchProviders } from './tmdb';
import { getStreamingAvailability } from './watchmode';
import { transformTMDBMovie } from './transform';
import { indexMovie, indexMovies } from '@/lib/search/meilisearch';
import type { OttPlatformKey, LanguageCode, PipelineStats } from '@/types';

// Configuration
const YEARS_TO_SYNC = [2020, 2021, 2022, 2023, 2024, 2025, 2026] as const;
const LANGUAGES_TO_SYNC: LanguageCode[] = ['hi', 'ta', 'te', 'ml', 'kn'] as const;
const MAX_PAGES_PER_LANGUAGE = 10; // Limit for initial sync, can be increased

// Platform mapping from TMDB provider names to our enum
const TMDB_PLATFORM_MAP: Record<string, OttPlatformKey> = {
  8: 'netflix',
  9: 'prime_video',
  337: 'disney_plus',
  299: 'hotstar',
  392: 'sonyliv',
  448: 'zee5',
  465: 'mx_player',
  531: 'jiocinema',
  192: 'aha_video',
  429: 'manorama_max',
  527: 'sun_nxt',
  283: 'voot',
  724: 'eros_now',
};

/**
 * Full sync: discover and sync all movies for configured years and languages
 */
export async function runFullSync(): Promise<PipelineStats> {
  const startTime = new Date();
  console.log(`🚀 Starting full sync at ${startTime.toISOString()}`);
  console.log(`📅 Years: ${YEARS_TO_SYNC.join(', ')}`);
  console.log(`🌐 Languages: ${LANGUAGES_TO_SYNC.join(', ')}`);

  const stats: PipelineStats = {
    moviesDiscovered: 0,
    moviesProcessed: 0,
    streamingInfoFetched: 0,
    errors: [],
    startTime,
    endTime: new Date(),
  };

  const moviesToSave: Array<{
    movieData: any;
    platforms: OttPlatformKey[];
  }> = [];

  // Discover and process movies for each year/language combination
  for (const year of YEARS_TO_SYNC) {
    for (const language of LANGUAGES_TO_SYNC) {
      console.log(`\n📊 Processing ${year} - ${language}`);

      try {
        // Discover movies
        const tmdbIds = await discoverAllMovies(year, language, MAX_PAGES_PER_LANGUAGE);
        stats.moviesDiscovered += tmdbIds.length;
        console.log(`  Discovered ${tmdbIds.length} movies`);

        // Process in batches
        const batchSize = 20;
        for (let i = 0; i < tmdbIds.length; i += batchSize) {
          const batch = tmdbIds.slice(i, i + batchSize);

          for (const tmdbId of batch) {
            try {
              // Fetch movie details and cast
              const [movieDetails, movieCast] = await Promise.all([
                getMovieDetails(tmdbId),
                getMovieCast(tmdbId).catch(() => null), // Cast may fail
              ]);

              // Transform to our schema
              const movieData = transformTMDBMovie(movieDetails, movieCast || undefined);

              // Get streaming availability
              let platforms: OttPlatformKey[] = [];

              // Try WatchMode first (if API key is configured)
              if (movieDetails.imdb_id) {
                const watchModeData = await getStreamingAvailability(movieDetails.imdb_id);
                platforms = watchModeData.platforms;
              }

              // Fallback to TMDB watch providers for India
              if (platforms.length === 0) {
                try {
                  const providers = await getWatchProviders(tmdbId);
                  const indianProviders = providers.results?.IN?.flatrate || [];
                  platforms = indianProviders
                    .map(p => TMDB_PLATFORM_MAP[p.provider_id])
                    .filter(Boolean) as OttPlatformKey[];
                } catch {
                  // Ignore errors fetching providers
                }
              }

              moviesToSave.push({ movieData, platforms });
              stats.moviesProcessed++;
              stats.streamingInfoFetched += platforms.length;

              if (stats.moviesProcessed % 100 === 0) {
                console.log(`  Processed ${stats.moviesProcessed} movies...`);
              }

              // Rate limiting
              await new Promise(resolve => setTimeout(resolve, 100));
            } catch (error: any) {
              stats.errors.push({ tmdbId, error: error.message });
              console.error(`  Error processing TMDB ID ${tmdbId}:`, error.message);
            }
          }

          // Save batch to database
          if (moviesToSave.length >= 100) {
            const { batchSaveMovies } = await import('./storage');
            const saveResult = await batchSaveMovies(moviesToSave);
            console.log(`  Saved ${saveResult.success} movies, ${saveResult.failed} failed`);
            moviesToSave.length = 0; // Clear array
          }
        }
      } catch (error: any) {
        console.error(`Error processing ${year} - ${language}:`, error);
      }
    }
  }

  // Save remaining movies
  if (moviesToSave.length > 0) {
    const { batchSaveMovies } = await import('./storage');
    const saveResult = await batchSaveMovies(moviesToSave);
    console.log(`Saved ${saveResult.success} movies, ${saveResult.failed} failed`);
  }

  // Sync to Typesense
  console.log('\n🔍 Syncing to Typesense...');
  await syncAllMoviesToTypesense();

  stats.endTime = new Date();
  printStats(stats);

  return stats;
}

/**
 * Daily incremental sync: check OTT availability for recent movies
 */
export async function runDailySync(): Promise<PipelineStats> {
  const startTime = new Date();
  console.log(`🔄 Starting daily sync at ${startTime.toISOString()}`);

  const stats: PipelineStats = {
    moviesDiscovered: 0,
    moviesProcessed: 0,
    streamingInfoFetched: 0,
    errors: [],
    startTime,
    endTime: new Date(),
  };

  try {
    // Get recent movies that need availability check
    // This would query movies where last_checked_at is more than 7 days ago
    // For now, we'll just sync the most popular recent movies

    const { getMoviesNeedingCheck } = await import('./storage');
    const moviesToCheck = await getMoviesNeedingCheck(7);

    console.log(`Checking ${moviesToCheck.length} movies for OTT availability updates`);

    for (const movie of moviesToCheck) {
      try {
        let platforms: OttPlatformKey[] = [];

        // Try WatchMode
        if (movie.imdb_id) {
          const watchModeData = await getStreamingAvailability(movie.imdb_id);
          platforms = watchModeData.platforms;
        }

        // Fallback to TMDB
        if (platforms.length === 0) {
          try {
            const providers = await getWatchProviders(movie.tmdb_id);
            const indianProviders = providers.results?.IN?.flatrate || [];
            platforms = indianProviders
              .map(p => TMDB_PLATFORM_MAP[p.provider_id])
              .filter(Boolean) as OttPlatformKey[];
          } catch {
            // Ignore errors
          }
        }

        // Update OTT availability
        const { upsertOttAvailability } = await import('./storage');
        await upsertOttAvailability(movie.id, platforms);

        // Update Typesense index
        await indexMovie(movie, platforms);

        stats.moviesProcessed++;
        stats.streamingInfoFetched += platforms.length;

      } catch (error: any) {
        stats.errors.push({ tmdbId: movie.tmdb_id, error: error.message });
      }
    }

    console.log(`Daily sync complete: ${stats.moviesProcessed} movies updated`);

  } catch (error: any) {
    console.error('Error during daily sync:', error);
    throw error;
  }

  stats.endTime = new Date();
  return stats;
}

/**
 * Sync all movies from database to Typesense search index
 */
export async function syncAllMoviesToTypesense(): Promise<void> {
  const supabase = (await import('@/lib/db/supabase')).getSupabaseAdmin();

  // Fetch all movies with their OTT availability
  let page = 0;
  const pageSize = 1000;
  let hasMore = true;

  while (hasMore) {
    const { data: movies, error } = await supabase
      .from('movies')
      .select(`
        *,
        ott_availability (platform, is_available)
      `)
      .range(page * pageSize, (page + 1) * pageSize - 1);

    if (error) throw error;
    if (!movies || movies.length === 0) {
      hasMore = false;
      break;
    }

    // Transform to Typesense documents
    const moviesWithPlatforms = movies.map((m: any) => ({
      movie: m,
      platforms: m.ott_availability
        .filter((o: any) => o.is_available)
        .map((o: any) => o.platform),
    }));

    // Index in Typesense
    await indexMovies(moviesWithPlatforms);

    console.log(`Indexed ${movies.length} movies (page ${page + 1})`);

    page++;
    hasMore = movies.length === pageSize;
  }

  console.log('Typesense sync complete!');
}

/**
 * Sync a single movie by TMDB ID
 */
export async function syncMovieByTmdbId(tmdbId: number): Promise<void> {
  console.log(`Syncing movie TMDB ID: ${tmdbId}`);

  // Fetch from TMDB
  const [movieDetails, movieCast] = await Promise.all([
    getMovieDetails(tmdbId),
    getMovieCast(tmdbId).catch(() => null),
  ]);

  // Transform
  const movieData = transformTMDBMovie(movieDetails, movieCast || undefined);

  // Get streaming availability
  let platforms: OttPlatformKey[] = [];
  if (movieDetails.imdb_id) {
    const watchModeData = await getStreamingAvailability(movieDetails.imdb_id);
    platforms = watchModeData.platforms;
  }

  // Save to database
  const { saveMovieWithAvailability } = await import('./storage');
  const { movie, isNew } = await saveMovieWithAvailability(movieData, platforms);

  // Sync to Typesense
  await indexMovie(movie, platforms);

  console.log(`Movie synced: ${movie.title} (isNew: ${isNew})`);
}

/**
 * Print pipeline statistics
 */
function printStats(stats: PipelineStats): void {
  const duration = (stats.endTime.getTime() - stats.startTime.getTime()) / 1000;

  console.log('\n📊 Pipeline Statistics');
  console.log('========================');
  console.log(`Duration: ${duration.toFixed(2)}s`);
  console.log(`Movies Discovered: ${stats.moviesDiscovered}`);
  console.log(`Movies Processed: ${stats.moviesProcessed}`);
  console.log(`Streaming Info Fetched: ${stats.streamingInfoFetched}`);
  console.log(`Errors: ${stats.errors.length}`);

  if (stats.errors.length > 0) {
    console.log('\n❌ Errors:');
    stats.errors.slice(0, 10).forEach(err => {
      console.log(`  TMDB ${err.tmdbId}: ${err.error}`);
    });
    if (stats.errors.length > 10) {
      console.log(`  ... and ${stats.errors.length - 10} more`);
    }
  }
}

/**
 * Get current database statistics
 */
export async function getStats() {
  const { getDatabaseStats } = await import('./storage');
  const stats = await getDatabaseStats();
  console.log('\n📊 Database Statistics');
  console.log('========================');
  console.log(`Total Movies: ${stats.totalMovies}`);
  console.log(`With OTT Availability: ${stats.moviesWithAvailability}`);
  console.log('\nPlatform Breakdown:');
  Object.entries(stats.platformBreakdown)
    .sort((a, b) => b[1] - a[1])
    .forEach(([platform, count]) => {
      console.log(`  ${platform}: ${count}`);
    });
  console.log('\nLanguage Breakdown:');
  Object.entries(stats.languageBreakdown)
    .sort((a, b) => b[1] - a[1])
    .forEach(([lang, count]) => {
      console.log(`  ${lang}: ${count}`);
    });

  return stats;
}
