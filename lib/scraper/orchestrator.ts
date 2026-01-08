/**
 * Scraping Orchestrator
 * Main pipeline for fetching articles, extracting OTT info, and storing in database
 */

import Parser from 'rss-parser';
import type { ParsedArticle, ScrapingResult, ScrapedArticleRecord } from './types';
import type { OttPlatformKey } from '@/types';
import { getEnabledSources } from './sources';
import { extractArticleContent, extractOTTInfoWithLLM, extractOTTInfoRuleBased } from './extractors';
import { getSupabaseAdmin } from '@/lib/db/supabase';

const parser = new Parser({
  timeout: 10000,
  customFields: {
    item: [['media:content', 'media']],
  },
});

/**
 * Fetch RSS feed items from a news source
 */
export async function fetchRSSFeed(sourceUrl: string): Promise<Parser.Item[]> {
  try {
    const feed = await parser.parseURL(sourceUrl);
    return feed.items || [];
  } catch (error) {
    console.error(`Error fetching RSS feed from ${sourceUrl}:`, error);
    return [];
  }
}

/**
 * Fetch article HTML content
 */
export async function fetchArticleHTML(url: string): Promise<string | null> {
  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
      },
      signal: AbortSignal.timeout(15000), // 15 second timeout
    });

    if (!response.ok) {
      console.error(`Failed to fetch article ${url}: ${response.status}`);
      return null;
    }

    return await response.text();
  } catch (error) {
    console.error(`Error fetching article HTML from ${url}:`, error);
    return null;
  }
}

/**
 * Process a single article: fetch, extract, and store
 */
export async function processArticle(
  url: string,
  sourceName: string,
  useLLM: boolean = true
): Promise<ScrapingResult> {
  const startTime = Date.now();

  try {
    // Fetch article HTML
    const html = await fetchArticleHTML(url);
    if (!html) {
      return {
        url,
        source: sourceName,
        success: false,
        error: 'Failed to fetch HTML',
        processedAt: new Date(),
      };
    }

    // Extract content
    const article = await extractArticleContent(html, url);
    if (!article) {
      return {
        url,
        source: sourceName,
        success: false,
        error: 'Failed to extract content',
        processedAt: new Date(),
      };
    }

    // Extract OTT information
    let extractedInfo;
    if (useLLM) {
      try {
        extractedInfo = await extractOTTInfoWithLLM(article);
      } catch (error: any) {
        // Check for rate limit errors
        if (error.message?.includes('rate_limit_exceeded') || error.message?.includes('429')) {
          console.log(`  ⏸️  Rate limited, using rule-based fallback`);
          extractedInfo = extractOTTInfoRuleBased(article);
        } else {
          throw error;
        }
      }
    } else {
      extractedInfo = extractOTTInfoRuleBased(article);
    }

    if (!extractedInfo) {
      return {
        url,
        source: sourceName,
        success: false,
        error: 'Failed to extract OTT info',
        processedAt: new Date(),
      };
    }

    // Check if article is relevant
    if (!extractedInfo.isAboutOTT || extractedInfo.movies.length === 0) {
      return {
        url,
        source: sourceName,
        success: true,
        extractedInfo,
        processedAt: new Date(),
      };
    }

    // Store in database
    await storeScrapedArticle({
      url,
      source_name: sourceName,
      title: article.title,
      scraped_at: new Date(),
      processed: true,
      extracted_movies: extractedInfo.movies.map((m) => ({
        title: m.title,
        platform: m.platform,
        release_date: m.releaseDate ? new Date(m.releaseDate) : undefined,
      })),
    });

    console.log(
      `[${sourceName}] Processed "${article.title}" - Found ${extractedInfo.movies.length} movies`
    );

    return {
      url,
      source: sourceName,
      success: true,
      extractedInfo,
      processedAt: new Date(),
    };
  } catch (error: any) {
    console.error(`Error processing article ${url}:`, error);

    // Store error record
    await storeScrapedArticle({
      url,
      source_name: sourceName,
      title: '',
      scraped_at: new Date(),
      processed: false,
      error_message: error.message,
    });

    return {
      url,
      source: sourceName,
      success: false,
      error: error.message,
      processedAt: new Date(),
    };
  }
}

/**
 * Store scraped article record in database
 */
async function storeScrapedArticle(record: ScrapedArticleRecord) {
  const supabase = getSupabaseAdmin();

  const { error } = await supabase.from('scraped_articles').upsert(
    {
      url: record.url,
      source_name: record.source_name,
      title: record.title,
      published_date: record.published_date?.toISOString(),
      scraped_at: record.scraped_at.toISOString(),
      processed: record.processed,
      error_message: record.error_message,
    },
    { onConflict: 'url' }
  );

  if (error) {
    console.error('Error storing scraped article:', error);
  }
}

/**
 * Check if an article was already scraped
 */
async function wasArticleScraped(url: string): Promise<boolean> {
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from('scraped_articles')
    .select('url')
    .eq('url', url)
    .single();

  return !error && !!data;
}

/**
 * Run daily scraping pipeline
 * Fetches RSS feeds, processes new articles, extracts OTT info
 */
export async function runDailyScrapingPipeline(options: {
  maxArticlesPerSource?: number;
  useLLM?: boolean;
} = {}): Promise<{
  totalArticles: number;
  processedArticles: number;
  successfulExtractions: number;
  errors: number;
  sourcesProcessed: string[];
}> {
  const { maxArticlesPerSource = 20, useLLM = true } = options;
  const sources = getEnabledSources();

  console.log(`� Starting daily scraping pipeline for ${sources.length} sources`);

  const stats = {
    totalArticles: 0,
    processedArticles: 0,
    successfulExtractions: 0,
    errors: 0,
    sourcesProcessed: [] as string[],
  };

  for (const source of sources) {
    console.log(`\n📰 Processing ${source.name}...`);

    try {
      // Fetch RSS feed
      const feedUrl = source.rssUrl || `${source.baseUrl}/feed/`;
      const items = await fetchRSSFeed(feedUrl);

      if (items.length === 0) {
        console.log(`  No items found for ${source.name}`);
        continue;
      }

      console.log(`  Found ${items.length} articles`);

      // Process recent articles
      const recentItems = items.slice(0, maxArticlesPerSource);
      stats.totalArticles += recentItems.length;

      for (const item of recentItems) {
        const link = item.link;
        if (!link) continue;

        // Skip if already scraped
        const alreadyScraped = await wasArticleScraped(link);
        if (alreadyScraped) {
          console.log(`  ⏭ Skipping (already processed): ${item.title?.substring(0, 50)}...`);
          continue;
        }

        // Process article
        const result = await processArticle(link, source.name, useLLM);
        stats.processedArticles++;

        if (result.success && result.extractedInfo?.isAboutOTT) {
          stats.successfulExtractions++;
        } else if (!result.success) {
          stats.errors++;
        }

        // Rate limiting - longer delay when using LLM to avoid rate limits
        if (useLLM) {
          await new Promise((resolve) => setTimeout(resolve, 3000)); // 3 seconds between LLM calls
        } else {
          await new Promise((resolve) => setTimeout(resolve, 1000));
        }
      }

      stats.sourcesProcessed.push(source.name);
      console.log(`  ✅ Processed ${source.name}`);
    } catch (error) {
      console.error(`  ❌ Error processing ${source.name}:`, error);
      stats.errors++;
    }
  }

  console.log('\n📊 Scraping Pipeline Stats');
  console.log('========================');
  console.log(`Total Articles: ${stats.totalArticles}`);
  console.log(`Processed: ${stats.processedArticles}`);
  console.log(`Successful Extractions: ${stats.successfulExtractions}`);
  console.log(`Errors: ${stats.errors}`);
  console.log(`Sources: ${stats.sourcesProcessed.join(', ')}`);

  return stats;
}

/**
 * Match extracted movies to database records
 * Attempts to find matching movies by title
 */
export async function matchExtractedMoviesToDatabase() {
  const supabase = getSupabaseAdmin();

  // Get all scraped articles with extracted movies
  const { data: scrapedArticles, error } = await supabase
    .from('scraped_articles')
    .select('*')
    .eq('processed', true)
    .is('error_message', null);

  if (error || !scrapedArticles) {
    console.error('Error fetching scraped articles:', error);
    return;
  }

  console.log(`Matching ${scrapedArticles.length} scraped articles to database...`);

  let matchedCount = 0;
  let unmatchedCount = 0;

  for (const article of scrapedArticles) {
    // Note: extracted_movies is stored as JSONB, but we need to parse it
    // This is a placeholder - actual implementation would need proper JSON handling
    const extractedMovies = (article as any).extracted_movies || [];

    for (const extracted of extractedMovies) {
      // Try to find movie by title (case-insensitive)
      const { data: movie, error: movieError } = await supabase
        .from('movies')
        .select('id')
        .ilike('title', `%${extracted.title}%`)
        .limit(1);

      if (!movieError && movie && movie.length > 0) {
        // Found match - update OTT availability
        await supabase.from('ott_availability').upsert(
          {
            movie_id: movie[0].id,
            platform: extracted.platform,
            is_available: true,
            source_url: article.url,
            source_name: article.source_name,
            last_checked_at: new Date().toISOString(),
          },
          { onConflict: 'movie_id,platform' }
        );

        matchedCount++;
      } else {
        unmatchedCount++;
      }
    }
  }

  console.log(`Matched: ${matchedCount}, Unmatched: ${unmatchedCount}`);

  return { matchedCount, unmatchedCount };
}
