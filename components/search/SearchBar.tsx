'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Search, X, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import { OTT_PLATFORMS } from '@/lib/utils/constants';
import type { MovieSearchResult } from '@/types';

interface SearchResult {
  document: MovieSearchResult;
  highlights: any[];
}

export function SearchBar() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const debounceRef = useRef<NodeJS.Timeout>();

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowResults(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Search function with debounce
  useEffect(() => {
    // Clear previous timeout
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    // Don't search for empty or very short queries
    if (!query || query.length < 2) {
      setResults([]);
      setShowResults(false);
      return;
    }

    // Debounce the search
    debounceRef.current = setTimeout(async () => {
      // Cancel previous request
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }

      abortControllerRef.current = new AbortController();
      setIsLoading(true);

      try {
        const response = await fetch(
          `/api/search?q=${encodeURIComponent(query)}&perPage=8`,
          { signal: abortControllerRef.current.signal }
        );

        if (!response.ok) throw new Error('Search failed');

        const data = await response.json();
        setResults(data.hits || []);
        setShowResults(true);
      } catch (error: any) {
        if (error.name !== 'AbortError') {
          console.error('Search error:', error);
        }
      } finally {
        setIsLoading(false);
      }
    }, 300);

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, [query]);

  const handleResultClick = (movieId: string) => {
    setShowResults(false);
    setQuery('');
    router.push(`/movie/${movieId}`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      setShowResults(false);
      router.push(`/search?q=${encodeURIComponent(query)}`);
    }
  };

  return (
    <div className="relative max-w-2xl mx-auto" ref={searchRef}>
      <form onSubmit={handleSubmit} className="relative">
        <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400 h-5 w-5 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search movies, directors..."
          className={cn(
            "w-full pl-12 pr-12 py-4 rounded-full",
            "bg-white shadow-lg focus:shadow-xl",
            "border-2 border-transparent focus:border-blue-500",
            "outline-none transition-all"
          )}
          autoFocus
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setResults([]);
              setShowResults(false);
            }}
            className="absolute right-4 top-1/2 transform -translate-y-1/2"
          >
            <X className="h-5 w-5 text-slate-400 hover:text-slate-600" />
          </button>
        )}
        {isLoading && (
          <Loader2 className="absolute right-12 top-1/2 transform -translate-y-1/2 h-5 w-5 animate-spin text-blue-500" />
        )}
      </form>

      {/* Autocomplete Dropdown */}
      {showResults && results.length > 0 && (
        <div className="absolute z-50 w-full mt-2 bg-white rounded-xl shadow-2xl border border-slate-200 max-h-96 overflow-y-auto">
          {results.map((result) => (
            <button
              key={result.document.id}
              onClick={() => handleResultClick(result.document.id)}
              className="w-full px-4 py-3 hover:bg-slate-50 transition-colors flex items-center gap-4 text-left"
            >
              {/* Poster */}
              <div className="w-12 h-16 flex-shrink-0 bg-slate-200 rounded overflow-hidden">
                {result.document.poster_url ? (
                  <img
                    src={result.document.poster_url}
                    alt={result.document.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">
                    🎬
                  </div>
                )}
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-slate-900 truncate">
                  {result.document.title}
                </div>
                <div className="text-sm text-slate-500 flex items-center gap-2">
                  <span>{result.document.year}</span>
                  {result.document.rating && (
                    <>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        ⭐ {result.document.rating.toFixed(1)}
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* Platforms */}
              {result.document.platforms && result.document.platforms.length > 0 && (
                <div className="flex gap-1 flex-shrink-0">
                  {result.document.platforms.slice(0, 3).map((platform) => {
                    const config = OTT_PLATFORMS[platform];
                    return config ? (
                      <span
                        key={platform}
                        className="w-6 h-6 rounded text-white flex items-center justify-center text-[10px] font-bold"
                        style={{ backgroundColor: config.color }}
                        title={config.name}
                      >
                        {config.name.charAt(0)}
                      </span>
                    ) : null;
                  })}
                </div>
              )}
            </button>
          ))}
        </div>
      )}

      {/* No Results */}
      {showResults && !isLoading && results.length === 0 && query.length >= 2 && (
        <div className="absolute z-50 w-full mt-2 bg-white rounded-xl shadow-lg border border-slate-200 p-4 text-center text-slate-500">
          No movies found for &quot;{query}&quot;
        </div>
      )}
    </div>
  );
}
