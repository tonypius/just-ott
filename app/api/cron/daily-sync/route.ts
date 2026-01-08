import { NextRequest, NextResponse } from 'next/server';
import { runDailyScrapingPipeline, matchExtractedMoviesToDatabase } from '@/lib/scraper';

// Verify cron secret to prevent unauthorized access
function verifyCronSecret(request: NextRequest): boolean {
  const authHeader = request.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET?.trim(); // Trim whitespace

  if (!cronSecret) {
    console.error('CRON_SECRET environment variable is not set');
    return false;
  }

  // Check Bearer token
  if (authHeader === `Bearer ${cronSecret}`) {
    return true;
  }

  // Check query parameter (for Vercel Cron)
  const url = new URL(request.url);
  const secretParam = url.searchParams.get('secret')?.trim();
  if (secretParam === cronSecret) {
    return true;
  }

  // Debug logging (remove in production if needed)
  console.log('Auth failed. Provided secret length:', secretParam?.length || 0);
  console.log('Expected secret length:', cronSecret.length);

  return false;
}

export const dynamic = 'force-dynamic';

// GET /api/cron/daily-sync
// Runs the daily scraping pipeline to fetch OTT release info from news sources
export async function GET(request: NextRequest) {
  // Verify authentication
  if (!verifyCronSecret(request)) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401 }
    );
  }

  console.log('🕐 Cron job triggered at', new Date().toISOString());

  try {
    // Check if LLM should be used
    const useLLM = process.env.ZAI_API_KEY || process.env.OPENAI_API_KEY ? true : false;
    console.log(`Using LLM for extraction: ${useLLM}`);

    // Run the daily scraping pipeline
    const scrapeStats = await runDailyScrapingPipeline({
      maxArticlesPerSource: 20,
      useLLM,
    });

    // Match extracted movies to database records
    const matchStats = await matchExtractedMoviesToDatabase();

    return NextResponse.json({
      success: true,
      message: 'Daily scraping completed',
      scraping: {
        totalArticles: scrapeStats.totalArticles,
        processedArticles: scrapeStats.processedArticles,
        successfulExtractions: scrapeStats.successfulExtractions,
        errors: scrapeStats.errors,
        sourcesProcessed: scrapeStats.sourcesProcessed,
      },
      matching: matchStats,
      timestamp: new Date().toISOString(),
    });

  } catch (error: any) {
    console.error('Cron job failed:', error);

    return NextResponse.json(
      {
        success: false,
        error: error.message,
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}

// POST /api/cron/daily-sync
// Manual trigger for testing (requires same auth)
export async function POST(request: NextRequest) {
  return GET(request);
}
