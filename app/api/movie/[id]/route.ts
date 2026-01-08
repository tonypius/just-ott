import { NextRequest, NextResponse } from 'next/server';
import { getMovieById } from '@/lib/db/queries';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

// GET /api/movie/[id]
// Get movie details with OTT availability
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const movie = await getMovieById(params.id);

    if (!movie) {
      return NextResponse.json(
        { error: 'Movie not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(movie);

  } catch (error: any) {
    console.error('Error fetching movie:', error);

    return NextResponse.json(
      {
        error: 'Failed to fetch movie',
        message: error.message,
      },
      { status: 500 }
    );
  }
}
