/**
 * News Sources for OTT Information Scraping
 * RSS feeds and website configurations
 */

import type { NewsSource } from './types';

/**
 * News sources that publish OTT release information
 * Focus on Bollywood and regional Indian cinema
 */
export const NEWS_SOURCES: NewsSource[] = [
  {
    name: 'Bollywood Hungama',
    rssUrl: 'https://www.bollywoodhungama.com/feed/',
    baseUrl: 'https://www.bollywoodhungama.com',
    articleSelector: 'article',
    language: 'en',
    enabled: true,
  },
  {
    name: 'Filmibeat',
    rssUrl: 'https://www.filmibeat.com/rss/entertainment-news.xml',
    baseUrl: 'https://www.filmibeat.com',
    articleSelector: 'article',
    topics: ['bollywood', 'tamil', 'telugu', 'malayalam', 'kannada'],
    language: 'en',
    enabled: true,
  },
  {
    name: 'IndiaGlitz',
    rssUrl: 'https://www.indiaglitz.com/rss/news.xml',
    baseUrl: 'https://www.indiaglitz.com',
    articleSelector: 'article',
    topics: ['tamil', 'telugu', 'malayalam', 'kannada'],
    language: 'en',
    enabled: true,
  },
  {
    name: 'Koimoi',
    rssUrl: 'https://www.koimoi.com/feed/',
    baseUrl: 'https://www.koimoi.com',
    articleSelector: 'article',
    language: 'en',
    enabled: true,
  },
  {
    name: 'Times of India Entertainment',
    rssUrl: 'https://timesofindia.indiatimes.com/rssfeeds/1081479906.cms',
    baseUrl: 'https://timesofindia.indiatimes.com',
    articleSelector: 'article',
    language: 'en',
    enabled: true,
  },
  {
    name: 'Indian Express Entertainment',
    rssUrl: 'https://indianexpress.com/feed/section/entertainment/',
    baseUrl: 'https://indianexpress.com',
    articleSelector: 'article',
    language: 'en',
    enabled: true,
  },
];

/**
 * Keywords that indicate an article is about OTT releases
 */
export const OTT_KEYWORDS = [
  'ott release',
  'ott platform',
  'streaming on',
  'now streaming',
  'coming to',
  'available on',
  'netflix',
  'prime video',
  'amazon prime',
  'disney+ hotstar',
  'hotstar',
  'sony liv',
  'zee5',
  'mx player',
  'jiocinema',
  'aha video',
  'sun nxt',
  'voot',
  'eros now',
  'manorama max',
];

/**
 * Platform name patterns for extraction
 */
export const PLATFORM_PATTERNS: Record<string, OttPlatformKey> = {
  netflix: 'netflix',
  'prime video': 'prime_video',
  'amazon prime': 'prime_video',
  'disney+ hotstar': 'hotstar',
  'disney plus hotstar': 'hotstar',
  hotstar: 'hotstar',
  'sony liv': 'sonyliv',
  sonyliv: 'sonyliv',
  zee5: 'zee5',
  'mx player': 'mx_player',
  mxplayer: 'mx_player',
  jiocinema: 'jiocinema',
  'jio cinema': 'jiocinema',
  'aha video': 'aha_video',
  aha: 'aha_video',
  'sun nxt': 'sun_nxt',
  sunnxt: 'sun_nxt',
  voot: 'voot',
  'eros now': 'eros_now',
  erosnow: 'eros_now',
  'manorama max': 'manorama_max',
};

/**
 * Get enabled news sources
 */
export function getEnabledSources(): NewsSource[] {
  return NEWS_SOURCES.filter((source) => source.enabled !== false);
}

/**
 * Check if a source is enabled
 */
export function isSourceEnabled(sourceName: string): boolean {
  const source = NEWS_SOURCES.find((s) => s.name === sourceName);
  return source?.enabled !== false;
}
