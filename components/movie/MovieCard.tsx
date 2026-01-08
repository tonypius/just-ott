import Link from 'next/link';
import Image from 'next/image';
import type { Movie, OttPlatformKey } from '@/types';
import { OTT_PLATFORMS } from '@/lib/utils/constants';
import { PlatformBadge } from './PlatformBadge';
import { Star } from 'lucide-react';

interface MovieCardProps {
  movie: {
    id: string;
    title: string;
    year: number;
    poster_url: string | null;
    rating: number | null;
    platforms?: OttPlatformKey[];
  };
}

export function MovieCard({ movie }: MovieCardProps) {
  return (
    <Link href={`/movie/${movie.id}`}>
      <div className="group relative bg-white rounded-xl shadow-md overflow-hidden hover:shadow-xl transition-all duration-300 cursor-pointer">
        {/* Poster */}
        <div className="relative aspect-[2/3] overflow-hidden bg-slate-200">
          {movie.poster_url ? (
            <img
              src={movie.poster_url}
              alt={movie.title}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-slate-400">
              <span className="text-4xl">🎬</span>
            </div>
          )}

          {/* Rating Badge */}
          {movie.rating && (
            <div className="absolute top-2 right-2 bg-black/70 text-white px-2 py-1 rounded-md flex items-center gap-1 text-sm">
              <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
              {movie.rating.toFixed(1)}
            </div>
          )}
        </div>

        {/* Info */}
        <div className="p-4">
          <h3 className="font-semibold text-slate-900 mb-1 line-clamp-2 group-hover:text-blue-600 transition-colors">
            {movie.title}
          </h3>
          <p className="text-sm text-slate-600 mb-3">{movie.year}</p>

          {/* Platforms */}
          {movie.platforms && movie.platforms.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {movie.platforms.slice(0, 3).map((platform) => {
                const config = OTT_PLATFORMS[platform];
                return config ? (
                  <span
                    key={platform}
                    className="px-2 py-0.5 text-xs rounded text-white"
                    style={{ backgroundColor: config.color }}
                  >
                    {config.name}
                  </span>
                ) : null;
              })}
              {movie.platforms.length > 3 && (
                <span className="px-2 py-0.5 text-xs bg-slate-200 text-slate-700 rounded">
                  +{movie.platforms.length - 3}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}
