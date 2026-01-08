import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

// GET /api/test-env
// Test endpoint to verify environment variables are loaded
export async function GET() {
  const cronSecret = process.env.CRON_SECRET;
  const hasSecret = !!cronSecret;
  const secretLength = cronSecret?.length || 0;

  return NextResponse.json({
    hasSecret,
    secretLength,
    // First few chars to verify it's loaded (never return full secret in production!)
    secretPreview: cronSecret ? `${cronSecret.substring(0, 4)}...` : 'not set',
    otherEnvVars: {
      SUPABASE_URL: !!process.env.SUPABASE_URL,
      MEILISEARCH_HOST: process.env.MEILISEARCH_HOST,
      ZAI_API_KEY: !!process.env.ZAI_API_KEY,
    }
  });
}
