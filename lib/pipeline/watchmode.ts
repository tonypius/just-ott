// WatchMode API Client
// https://api.watchmode.com/

import { TMDB_IMAGE_BASE } from '@/lib/utils/constants';
import type { OttPlatformKey } from '@/types';

const WATCHMODE_BASE_URL = 'https://api.watchmode.com/v1';
const WATCHMODE_API_KEY = process.env.WATCHMODE_API_KEY;

if (!WATCHMODE_API_KEY) {
  console.warn('WATCHMODE_API_KEY environment variable is not set. OTT availability will be limited.');
}

// Helper to make WatchMode API requests
async function watchmodeFetch<T>(endpoint: string): Promise<T | null> {
  if (!WATCHMODE_API_KEY) {
    console.warn('WatchMode API key not configured');
    return null;
  }

  const url = new URL(`${WATCHMODE_BASE_URL}${endpoint}`);
  url.searchParams.append('apiKey', WATCHMODE_API_KEY);

  try {
    const response = await fetch(url.toString());

    if (!response.ok) {
      console.error(`WatchMode API error: ${response.status} ${response.statusText}`);
      return null;
    }

    return response.json();
  } catch (error) {
    console.error('WatchMode API request failed:', error);
    return null;
  }
}

// Map TMDB IMDb ID to WatchMode title ID
export async function getTitleByImdbId(imdbId: string): Promise<{ id: number } | null> {
  return watchmodeFetch<{ id: number }>(`/search/?search_field=imdbID&search_value=${imdbId}`);
}

// Get streaming sources for a title
export interface StreamingSource {
  name: string;
  type: 'sub' | 'free' | 'rent' | 'buy';
  region: string;
  sources: string[];
  web_url: string;
  price?: number;
  format?: 'HD' | '4K' | 'SD';
}

export async function getTitleSources(titleId: number): Promise<StreamingSource[] | null> {
  return watchmodeFetch<StreamingSource[]>(`/title/${titleId}/sources/`);
}

// Get detailed title information
export interface TitleDetails {
  id: number;
  title: string;
  year: number;
  type: 'movie' | 'tv_show';
  imdb_id: string;
  tmdb_id: number;
  poster_url: string;
  backdrop_url: string;
  plot_overview: string;
  runtime_minutes: number;
  genres: string[];
  release_date: string;
}

export async function getTitleDetails(titleId: number): Promise<TitleDetails | null> {
  return watchmodeFetch<TitleDetails>(`/title/${titleId}/details/`);
}

// Platform name mapping (WatchMode to our internal names)
const PLATFORM_MAPPING: Record<string, OttPlatformKey> = {
  'netflix': 'netflix',
  'amazon_prime': 'prime_video',
  'prime_video': 'prime_video',
  'disney': 'disney_plus',
  'disney_plus': 'disney_plus',
  'hotstar': 'hotstar',
  'hulu': 'hotstar', // For Indian context, map Hulu to Hotstar
  'sony_liv': 'sonyliv',
  'sonyliv': 'sonyliv',
  'zee5': 'zee5',
  'mx_player': 'mx_player',
  'jio_cinema': 'jiocinema',
  'jiocinema': 'jiocinema',
  'aha': 'aha_video',
  'aha_video': 'aha_video',
  'manorama_max': 'manorama_max',
  'sun_nxt': 'sun_nxt',
  'sunnxt': 'sun_nxt',
  'voot': 'voot',
  'eros_now': 'eros_now',
};

// Map WatchMode source name to our platform enum
export function mapPlatformName(platformName: string): OttPlatformKey | null {
  const normalizedName = platformName.toLowerCase().replace(/[\s-]/g, '_');
  return PLATFORM_MAPPING[normalizedName] || null;
}

// Get streaming availability for a movie by IMDb ID
export async function getStreamingAvailability(imdbId: string): Promise<{
  platforms: OttPlatformKey[];
  details: Array<{ platform: OttPlatformKey; type: string; webUrl?: string }>;
}> {
  if (!WATCHMODE_API_KEY) {
    return { platforms: [], details: [] };
  }

  // First, get the WatchMode title ID
  const titleResult = await getTitleByImdbId(imdbId);
  if (!titleResult || !titleResult.id) {
    console.log(`No WatchMode title found for IMDb ID: ${imdbId}`);
    return { platforms: [], details: [] };
  }

  // Get streaming sources
  const sources = await getTitleSources(titleResult.id);
  if (!sources) {
    return { platforms: [], details: [] };
  }

  // Filter for Indian region (IN) and subscription sources
  const indianSubscriptionSources = sources.filter(
    source => source.region === 'IN' && source.type === 'sub'
  );

  const platforms: OttPlatformKey[] = [];
  const details: Array<{ platform: OttPlatformKey; type: string; webUrl?: string }> = [];

  for (const source of indianSubscriptionSources) {
    const platform = mapPlatformName(source.name);
    if (platform) {
      platforms.push(platform);
      details.push({
        platform,
        type: source.type,
        webUrl: source.web_url,
      });
    }
  }

  return { platforms, details };
}

// Check if a movie is available on any Indian OTT platform
export async function isAvailableOnIndianOtt(imdbId: string): Promise<boolean> {
  const { platforms } = await getStreamingAvailability(imdbId);
  return platforms.length > 0;
}
