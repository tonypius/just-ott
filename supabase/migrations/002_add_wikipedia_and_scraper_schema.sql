-- Migration: Add Wikipedia and Scraper support
-- This adds fields for Wikipedia as primary data source and scraper tracking

-- Add Wikipedia fields to movies table
ALTER TABLE movies ADD COLUMN IF NOT EXISTS wikipedia_title VARCHAR(500) UNIQUE;
ALTER TABLE movies ADD COLUMN IF NOT EXISTS wikipedia_url TEXT;

-- Create unique index on wikipedia_title
CREATE UNIQUE INDEX IF NOT EXISTS idx_movies_wikipedia_title ON movies(wikipedia_title) WHERE wikipedia_title IS NOT NULL;

-- Update OTT availability table to include scraper sources
ALTER TABLE ott_availability ADD COLUMN IF NOT EXISTS source_url TEXT;
ALTER TABLE ott_availability ADD COLUMN IF NOT EXISTS source_name TEXT;
ALTER TABLE ott_availability ADD COLUMN IF NOT EXISTS announcement_date DATE;

-- Scraped articles tracking table
CREATE TABLE IF NOT EXISTS scraped_articles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    url TEXT UNIQUE NOT NULL,
    source_name TEXT NOT NULL,
    title TEXT,
    published_date TIMESTAMPTZ,
    scraped_at TIMESTAMPTZ DEFAULT NOW(),
    processed BOOLEAN DEFAULT FALSE,
    extracted_movies JSONB, -- [{title, platform, release_date}]
    error_message TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for scraped_articles
CREATE INDEX IF NOT EXISTS idx_scraped_articles_url ON scraped_articles(url);
CREATE INDEX IF NOT EXISTS idx_scraped_articles_source ON scraped_articles(source_name);
CREATE INDEX IF NOT EXISTS idx_scraped_articles_processed ON scraped_articles(processed);
CREATE INDEX IF NOT EXISTS idx_scraped_articles_scraped_at ON scraped_articles(scraped_at);

-- Row Level Security for scraped_articles
ALTER TABLE scraped_articles ENABLE ROW LEVEL SECURITY;

-- Public read access for scraped_articles (for transparency)
CREATE POLICY "Public read access for scraped_articles" ON scraped_articles
    FOR SELECT USING (true);

-- Service role can insert/update scraped_articles
CREATE POLICY "Service role can insert scraped_articles" ON scraped_articles
    FOR INSERT WITH CHECK (true);
CREATE POLICY "Service role can update scraped_articles" ON scraped_articles
    FOR UPDATE USING (true);

-- Update movies table to make tmdb_id optional (since we're using Wikipedia now)
ALTER TABLE movies ALTER COLUMN tmdb_id DROP NOT NULL;

-- Drop the UNIQUE constraint on tmdb_id
ALTER TABLE movies DROP CONSTRAINT IF EXISTS movies_tmdb_id_key;

-- Create unique index on imdb_id as alternative identifier
CREATE UNIQUE INDEX IF NOT EXISTS idx_movies_imdb_unique ON movies(imdb_id) WHERE imdb_id IS NOT NULL;

-- Comment new fields
COMMENT ON COLUMN movies.wikipedia_title IS 'Wikipedia page title (used as primary identifier)';
COMMENT ON COLUMN movies.wikipedia_url IS 'Full URL to Wikipedia page';
COMMENT ON COLUMN ott_availability.source_url IS 'URL of news article confirming availability';
COMMENT ON COLUMN ott_availability.source_name IS 'Name of news source (e.g., Bollywood Hungama)';
COMMENT ON COLUMN ott_availability.announcement_date IS 'Date when OTT release was announced';
COMMENT ON TABLE scraped_articles IS 'Tracks all articles scraped for OTT release information';
