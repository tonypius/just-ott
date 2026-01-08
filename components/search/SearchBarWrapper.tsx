'use client';

import { Suspense } from 'react';
import { SearchBar } from '@/components/search/SearchBar';

export function SearchBarWrapper() {
  return (
    <Suspense fallback={<div className="h-14" />}>
      <SearchBar />
    </Suspense>
  );
}
