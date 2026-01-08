import { NextRequest, NextResponse } from 'next/server';
import { searchMovies } from '@/lib/search/queries';

export const dynamic = 'force-dynamic';
export const runtime = 'edge'; // Edge runtime for faster responses

// GET /api/search?q=query&page=1&platforms=netflix,prime&languages=hi,ta
// Search for movies with filters
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const query = searchParams.get('q') || '';
  const page = parseInt(searchParams.get('page') || '1');
  const perPage = parseInt(searchParams.get('perPage') || '20');
  const platforms = searchParams.get('platforms')?.split(',').filter(Boolean);
  const languages = searchParams.get('languages')?.split(',').filter(Boolean);
  const genres = searchParams.get('genres')?.split(',').filter(Boolean);
  const year = searchParams.get('year') ? parseInt(searchParams.get('year')!) : undefined;
  const minRating = searchParams.get('minRating') ? parseFloat(searchParams.get('minRating')!) : undefined;
  const sortBy = searchParams.get('sortBy') || undefined;

  // Validate query
  if (query.length < 2) {
    return NextResponse.json({
      hits: [],
      found: 0,
      page: 1,
      totalPages: 0,
    });
  }

  try {
    const results = await searchMovies({
      query,
      page,
      perPage,
      platforms: platforms as string[] | undefined,
      languages: languages as string[] | undefined,
      genres: genres as string[] | undefined,
      year,
      minRating,
      sortBy,
    });

    return NextResponse.json(results);

  } catch (error: any) {
    console.error('Search error:', error);

    return NextResponse.json(
      {
        error: 'Search failed',
        message: error.message,
        hits: [],
        found: 0,
        page: 1,
        totalPages: 0,
      },
      { status: 500 }
    );
  }
}
