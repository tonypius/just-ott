/**
 * Seed Script - Populate initial movie data from Wikipedia
 *
 * Usage: npm run seed
 */

// Load environment variables from .env file
import { config } from 'dotenv';
config();

import { transformWikipediaToMovie } from '../lib/wikipedia';
import { getSupabaseAdmin } from '../lib/db/supabase';
import { indexMovie } from '../lib/search/meilisearch';

// Sample movies to seed (Bollywood & South Indian popular movies)
const SAMPLE_MOVIES = [
  // Recent Bollywood hits
  'Jawan_(2023_film)',
  'Pathaan_(film)',
  'RRR_(film)',
  'KGF:_Chapter_2',
  'Dangal_(film)',
  'Baahubali_2:_The_Conclusion',
  '3_Idiots',
  'PK_(film)',
  'Bajrangi_Bhaijaan',
  'Sultan_(2016_film)',
  // South Indian
  'Kantara_(film)',
  'Pushpa:_The_Rise',
  'Vikram_(2022_film)',
  'K.G.F:_Chapter_1',
  'Baahubali:_The_Beginning',
  'Sairat_(film)',
  'Kabali_(film)',
  'M.S._Dhoni:_The_Untold_Story',
  'Sanju_(film)',
  'Drishyam_(2015_film)',
];

async function seedMovies() {
  console.log('🌱 Starting seed process...');
  console.log(`📝 Seeding ${SAMPLE_MOVIES.length} movies from Wikipedia\n`);

  const supabase = getSupabaseAdmin();
  let successCount = 0;
  let skipCount = 0;
  let errorCount = 0;

  for (let i = 0; i < SAMPLE_MOVIES.length; i++) {
    const wikipediaTitle = SAMPLE_MOVIES[i];
    console.log(`[${i + 1}/${SAMPLE_MOVIES.length}] Processing: ${wikipediaTitle}`);

    try {
      // Check if movie already exists
      const { data: existing } = await supabase
        .from('movies')
        .select('id, wikipedia_title')
        .eq('wikipedia_title', wikipediaTitle)
        .single();

      if (existing) {
        console.log(`  ⏭️  Already exists, skipping\n`);
        skipCount++;
        continue;
      }

      // Fetch and transform movie data from Wikipedia
      const movieData = await transformWikipediaToMovie(wikipediaTitle);

      if (!movieData) {
        console.log(`  ❌ Failed to fetch from Wikipedia\n`);
        errorCount++;
        continue;
      }

      // Insert into database
      const { data: movie, error } = await supabase
        .from('movies')
        .insert({
          wikipedia_title: movieData.wikipedia_title,
          wikipedia_url: movieData.wikipedia_url,
          imdb_id: movieData.imdb_id,
          title: movieData.title,
          original_title: movieData.original_title,
          year: movieData.year,
          release_date: movieData.release_date?.toISOString().split('T')[0],
          content_type: movieData.content_type,
          plot: movieData.plot,
          runtime: movieData.runtime,
          genres: movieData.genres,
          poster_url: movieData.poster_url,
          backdrop_url: movieData.backdrop_url,
          primary_language: movieData.primary_language,
          languages: movieData.languages,
          "cast": movieData.cast,
          crew: movieData.crew,
          director: movieData.director,
        })
        .select()
        .single();

      if (error) {
        console.log(`  ❌ Database error: ${error.message}\n`);
        errorCount++;
        continue;
      }

      // Index in Meilisearch (with no platforms initially)
      await indexMovie(movie, []);

      console.log(`  ✅ Added: ${movie.title} (${movie.year})\n`);
      successCount++;
    } catch (error: any) {
      console.log(`  ❌ Error: ${error.message}\n`);
      errorCount++;
    }

    // Small delay to be respectful to Wikipedia API
    await new Promise(resolve => setTimeout(resolve, 500));
  }

  console.log('\n📊 Seed Results');
  console.log('================');
  console.log(`✅ Successfully added: ${successCount}`);
  console.log(`⏭️  Skipped (exists): ${skipCount}`);
  console.log(`❌ Errors: ${errorCount}`);
  console.log(`📬 Total processed: ${SAMPLE_MOVIES.length}\n`);
}

// Run the seed
seedMovies()
  .then(() => {
    console.log('✨ Seed completed successfully!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('💥 Seed failed:', error);
    process.exit(1);
  });
