import { notFound } from 'next/navigation';
import Image from 'next/image';
import { getMovieById } from '@/lib/db/queries';
import { MovieDetails } from '@/components/movie/MovieDetails';
import type { Metadata } from 'next';

// Force dynamic rendering (don't cache at build time)
export const dynamic = 'force-dynamic';

interface PageProps {
  params: { id: string };
}

// Generate metadata for SEO
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const movie = await getMovieById(params.id);

  if (!movie) {
    return { title: 'Movie Not Found' };
  }

  const availablePlatforms = movie.ott_availability
    .filter((o: any) => o.is_available)
    .map((o: any) => o.platform);

  const platformNames = availablePlatforms.length > 0
    ? availablePlatforms.join(', ')
    : 'Not available on OTT';

  return {
    title: `${movie.title} (${movie.year}) - JustOTT`,
    description: movie.plot?.slice(0, 160) || `Find ${movie.title} on OTT platforms`,
    openGraph: {
      images: movie.poster_url ? [movie.poster_url] : [],
    },
  };
}

export default async function MoviePage({ params }: PageProps) {
  const movie = await getMovieById(params.id);

  if (!movie) {
    notFound();
  }

  return <MovieDetails movie={movie} />;
}
