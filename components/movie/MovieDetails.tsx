'use client';

import { Movie, OttAvailability } from '@/types';
import { OTT_PLATFORMS } from '@/lib/utils/constants';
import { PlatformBadge } from './PlatformBadge';
import { Star, Clock, Calendar, Film, Languages } from 'lucide-react';

interface MovieDetailsProps {
  movie: Movie & { ott_availability: OttAvailability[] };
}

export function MovieDetails({ movie }: MovieDetailsProps) {
  const availablePlatforms = movie.ott_availability.filter(o => o.is_available);

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Hero Section with Backdrop */}
      {movie.backdrop_url && (
        <div className="relative h-64 md:h-96 w-full overflow-hidden">
          <div
            className="absolute inset-0 bg-cover bg-center blur-sm opacity-30"
            style={{ backgroundImage: `url(${movie.backdrop_url})` }}
          />
        </div>
      )}

      <div className="container mx-auto px-4 py-8 -mt-32 relative z-10">
        <div className="grid md:grid-cols-[300px_1fr] gap-8">
          {/* Poster */}
          <div className="hidden md:block">
            <div className="sticky top-8">
              {movie.poster_url ? (
                <img
                  src={movie.poster_url}
                  alt={movie.title}
                  className="w-full rounded-xl shadow-2xl"
                />
              ) : (
                <div className="w-full aspect-[2/3] bg-slate-200 rounded-xl flex items-center justify-center">
                  <Film className="w-16 h-16 text-slate-400" />
                </div>
              )}
            </div>
          </div>

          {/* Details */}
          <div className="bg-white rounded-xl shadow-lg p-6 md:p-8">
            {/* Title and Year */}
            <h1 className="text-3xl md:text-4xl font-bold text-slate-900 mb-2">
              {movie.title}
            </h1>
            <div className="flex flex-wrap items-center gap-4 text-slate-600 mb-6">
              <span className="text-xl">{movie.year}</span>
              {movie.rating && (
                <span className="flex items-center gap-1">
                  <Star className="w-5 h-5 fill-yellow-400 text-yellow-400" />
                  {movie.rating.toFixed(1)}
                </span>
              )}
              {movie.runtime && (
                <span className="flex items-center gap-1">
                  <Clock className="w-4 h-4" />
                  {movie.runtime} min
                </span>
              )}
            </div>

            {/* OTT Availability - THE MAIN FEATURE */}
            <div className="mb-8">
              <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                <span>Streaming on</span>
              </h2>

              {availablePlatforms.length > 0 ? (
                <div className="flex flex-wrap gap-3">
                  {availablePlatforms.map((ott) => (
                    <PlatformBadge
                      key={ott.id}
                      platform={ott.platform}
                      availableSince={ott.available_since}
                    />
                  ))}
                </div>
              ) : (
                <div className="bg-slate-100 rounded-lg p-4 text-slate-600">
                  Currently not available on any Indian OTT platform
                </div>
              )}
            </div>

            {/* Plot */}
            {movie.plot && (
              <div className="mb-8">
                <h2 className="text-xl font-semibold mb-3">Synopsis</h2>
                <p className="text-slate-700 leading-relaxed">{movie.plot}</p>
              </div>
            )}

            {/* Genres */}
            {movie.genres && movie.genres.length > 0 && (
              <div className="mb-8">
                <h2 className="text-lg font-semibold mb-3">Genres</h2>
                <div className="flex flex-wrap gap-2">
                  {movie.genres.map((genre) => (
                    <span
                      key={genre}
                      className="px-3 py-1 bg-slate-100 text-slate-700 rounded-full text-sm"
                    >
                      {genre}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Languages */}
            {movie.languages && movie.languages.length > 0 && (
              <div className="mb-8">
                <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
                  <Languages className="w-5 h-5" />
                  Languages
                </h2>
                <div className="flex flex-wrap gap-2">
                  {movie.languages.map((lang) => (
                    <span
                      key={lang}
                      className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-sm"
                    >
                      {lang.toUpperCase()}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Release Date */}
            {movie.release_date && (
              <div className="mb-8">
                <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
                  <Calendar className="w-5 h-5" />
                  Release Date
                </h2>
                <p className="text-slate-700">
                  {new Date(movie.release_date).toLocaleDateString('en-IN', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })}
                </p>
              </div>
            )}

            {/* Director */}
            {movie.director && (
              <div className="mb-8">
                <h2 className="text-lg font-semibold mb-3">Director</h2>
                <p className="text-slate-700">{movie.director}</p>
              </div>
            )}

            {/* Cast */}
            {movie.cast && movie.cast.length > 0 && (
              <div className="mb-8">
                <h2 className="text-lg font-semibold mb-4">Cast</h2>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {movie.cast.slice(0, 12).map((person) => (
                    <div key={person.order} className="flex items-center gap-3">
                      {person.profile_path ? (
                        <img
                          src={person.profile_path}
                          alt={person.name}
                          className="w-12 h-12 rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-slate-200 flex items-center justify-center">
                          <span className="text-slate-500 text-xs">
                            {person.name.split(' ').map(n => n[0]).join('')}
                          </span>
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900 truncate">{person.name}</p>
                        <p className="text-sm text-slate-500 truncate">{person.character}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
