/**
 * Scraper Types
 * Types for OTT availability scraping from news articles
 */

import type { OttPlatformKey } from '@/types';

// News source configuration
export interface NewsSource {
  name: string;
  rssUrl?: string;
  baseUrl?: string;
  articleSelector?: string;
  topics?: string[];
  language?: string;
  enabled?: boolean;
}

// RSS feed item
export interface RSSFeedItem {
  title: string;
  link: string;
  pubDate?: string;
  content?: string;
  contentSnippet?: string;
  guid?: string;
  isoDate?: string;
}

// Parsed article
export interface ParsedArticle {
  url: string;
  source: string;
  title: string;
  content: string;
  publishedAt?: Date;
}

// Extracted OTT information
export interface ExtractedOTTInfo {
  movies: Array<{
    title: string;
    platform: OttPlatformKey;
    releaseDate?: string;
    announcementDate?: string;
  }>;
  isAboutOTT: boolean;
  confidence: number; // 0-1
}

// Scraping result
export interface ScrapingResult {
  url: string;
  source: string;
  success: boolean;
  extractedInfo?: ExtractedOTTInfo;
  error?: string;
  processedAt: Date;
}

// Article record for database
export interface ScrapedArticleRecord {
  url: string;
  source_name: string;
  title: string;
  published_date?: Date;
  scraped_at: Date;
  processed: boolean;
  extracted_movies?: Array<{
    title: string;
    platform: OttPlatformKey;
    release_date?: Date;
  }>;
  error_message?: string;
}
