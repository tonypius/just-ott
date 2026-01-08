'use client';

import { useSearchParams } from 'next/navigation';
import { useState, useEffect, Suspense } from 'react';
import { SearchBarWrapper } from '@/components/search/SearchBarWrapper';
import { MovieCard } from '@/components/movie/MovieCard';
import type { MovieSearchResult } from '@/types';

// Force dynamic rendering
export const dynamic = 'force-dynamic';

function SearchResults() {
  const searchParams = useSearchParams();
  const query = searchParams.get('q') || '';
  const [results, setResults] = useState<MovieSearchResult[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalResults, setTotalResults] = useState(0);

  useEffect(() => {
    async function fetchResults() {
      if (!query || query.length < 2) {
        setResults([]);
        setTotalResults(0);
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(query)}&page=${page}&perPage=20`);
        const data = await response.json();
        setResults(data.hits?.map((h: any) => h.document) || []);
        setTotalResults(data.found || 0);
      } catch (error) {
        console.error('Search error:', error);
        setResults([]);
        setTotalResults(0);
      } finally {
        setIsLoading(false);
      }
    }

    fetchResults();
  }, [query, page]);

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Search Header */}
      <div className="bg-white border-b sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4">
          <SearchBarWrapper />
        </div>
      </div>

      {/* Results */}
      <div className="container mx-auto px-4 py-8">
        {query && (
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-slate-900">
              {isLoading ? (
                'Searching...'
              ) : (
                <>
                  {totalResults} results for &quot;{query}&quot;
                </>
              )}
            </h1>
          </div>
        )}

        {!query && (
          <div className="text-center py-12">
            <p className="text-slate-600">Enter a movie title or director name to search</p>
          </div>
        )}

        {isLoading && query && (
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="bg-slate-200 aspect-[2/3] rounded-xl mb-2" />
                <div className="bg-slate-200 h-4 rounded mb-1" />
                <div className="bg-slate-200 h-3 rounded w-1/2" />
              </div>
            ))}
          </div>
        )}

        {!isLoading && results.length > 0 && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {results.map((movie) => (
                <MovieCard key={movie.id} movie={movie} />
              ))}
            </div>

            {/* Pagination */}
            {totalResults > 20 && (
              <div className="flex justify-center gap-2 mt-8">
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="px-4 py-2 bg-white rounded-lg shadow disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Previous
                </button>
                <span className="px-4 py-2 bg-white rounded-lg shadow">
                  Page {page}
                </span>
                <button
                  onClick={() => setPage(p => p + 1)}
                  disabled={page * 20 >= totalResults}
                  className="px-4 py-2 bg-white rounded-lg shadow disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}

        {!isLoading && query && results.length === 0 && (
          <div className="text-center py-12">
            <p className="text-slate-600 text-lg">No movies found for &quot;{query}&quot;</p>
            <p className="text-slate-500 text-sm mt-2">Try different keywords or check the spelling</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
      <SearchResults />
    </Suspense>
  );
}
