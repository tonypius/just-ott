-- JustOTT Database Schema
-- Run this in Supabase SQL Editor

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Enable pg_trgm for fuzzy text search
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Content types enum
CREATE TYPE content_type AS ENUM ('movie', 'tv_show', 'documentary');

-- Language codes enum (Indian languages + English)
CREATE TYPE language_code AS ENUM ('hi', 'ta', 'te', 'ml', 'kn', 'en', 'pa', 'mr', 'gu', 'bn');

-- OTT platforms enum
CREATE TYPE ott_platform AS ENUM (
  'netflix',
  'prime_video',
  'disney_plus',
  'hotstar',
  'sonyliv',
  'zee5',
  'mx_player',
  'jiocinema',
  'aha_video',
  'manorama_max',
  'sun_nxt',
  'voot',
  'eros_now'
);

-- Movies table (Primary entity)
CREATE TABLE movies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tmdb_id INTEGER UNIQUE NOT NULL,
    imdb_id VARCHAR(20),
    title VARCHAR(500) NOT NULL,
    original_title VARCHAR(500),
    year INTEGER NOT NULL,
    release_date DATE,
    content_type content_type NOT NULL DEFAULT 'movie',

    -- Metadata
    plot TEXT,
    runtime INTEGER, -- in minutes
    genres TEXT[], -- ['Drama', 'Action', 'Thriller']
    poster_url TEXT,
    backdrop_url TEXT,
    trailer_url TEXT,
    rating DECIMAL(3,1), -- TMDB rating
    vote_count INTEGER,
    popularity DECIMAL(10,2),

    -- Regional content
    primary_language language_code NOT NULL,
    languages language_code[], -- Multiple languages

    -- Cast & Crew (JSON for flexibility)
    "cast" JSONB, -- [{name, character, profile_path, order}]
    crew JSONB, -- [{name, job, department, profile_path}]
    director VARCHAR(255), -- Denormalized for search

    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    last_checked_at TIMESTAMPTZ -- Last OTT availability check
);

-- OTT availability table (Tracks current streaming status)
CREATE TABLE ott_availability (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    movie_id UUID REFERENCES movies(id) ON DELETE CASCADE,
    platform ott_platform NOT NULL,
    is_available BOOLEAN DEFAULT true,

    -- Release tracking
    available_since DATE, -- When it became available
    available_until DATE, -- If known (removal date)
    added_to_platform_at TIMESTAMPTZ,

    -- Quality info
    video_quality TEXT[], -- ['4K', '1080p', '720p']
    audio_tracks language_code[],
    subtitle_languages language_code[],

    -- Metadata
    last_checked_at TIMESTAMPTZ DEFAULT NOW(),

    -- Ensure one record per platform per movie
    UNIQUE(movie_id, platform)
);

-- Historical tracking (for analytics)
CREATE TABLE ott_availability_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    movie_id UUID REFERENCES movies(id) ON DELETE CASCADE,
    platform ott_platform NOT NULL,
    event_type VARCHAR(20) NOT NULL, -- 'added', 'removed'
    event_date DATE NOT NULL,
    recorded_at TIMESTAMPTZ DEFAULT NOW()
);

-- Upcoming releases table
CREATE TABLE upcoming_ott_releases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    movie_id UUID REFERENCES movies(id) ON DELETE CASCADE,
    platform ott_platform NOT NULL,
    expected_release_date DATE,
    announcement_date DATE,
    source TEXT, -- Where this info came from
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    CONSTRAINT valid_release CHECK (expected_release_date > CURRENT_DATE)
);

-- Search tracking (for analytics)
CREATE TABLE search_queries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    query TEXT NOT NULL,
    results_count INTEGER,
    clicked_movie_id UUID,
    searched_at TIMESTAMPTZ DEFAULT NOW(),
    ip_address INET,
    user_agent TEXT
);

-- Indexes for performance
CREATE INDEX idx_movies_tmdb ON movies(tmdb_id);
CREATE INDEX idx_movies_imdb ON movies(imdb_id) WHERE imdb_id IS NOT NULL;
CREATE INDEX idx_movies_year ON movies(year);
CREATE INDEX idx_movies_language ON movies(primary_language);
CREATE INDEX idx_movies_director ON movies(director) WHERE director IS NOT NULL;
CREATE INDEX idx_movies_title_trgm ON movies USING gin(title gin_trgm_ops);
CREATE INDEX idx_ott_movie_platform ON ott_availability(movie_id, platform);
CREATE INDEX idx_ott_platform_available ON ott_availability(platform, is_available) WHERE is_available = true;
CREATE INDEX idx_upcoming_releases_date ON upcoming_ott_releases(expected_release_date);

-- Trigger to update updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_movies_updated_at BEFORE UPDATE ON movies
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_upcoming_updated_at BEFORE UPDATE ON upcoming_ott_releases
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Row Level Security (RLS) Policies
ALTER TABLE movies ENABLE ROW LEVEL SECURITY;
ALTER TABLE ott_availability ENABLE ROW LEVEL SECURITY;
ALTER TABLE ott_availability_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE upcoming_ott_releases ENABLE ROW LEVEL SECURITY;
ALTER TABLE search_queries ENABLE ROW LEVEL SECURITY;

-- Public read access for movies
CREATE POLICY "Public read access for movies" ON movies
    FOR SELECT USING (true);

-- Public read access for OTT availability
CREATE POLICY "Public read access for ott_availability" ON ott_availability
    FOR SELECT USING (true);

-- Public read access for upcoming releases
CREATE POLICY "Public read access for upcoming_ott_releases" ON upcoming_ott_releases
    FOR SELECT USING (true);

-- Service role can insert/update (for the pipeline)
CREATE POLICY "Service role can insert movies" ON movies
    FOR INSERT WITH CHECK (true);
CREATE POLICY "Service role can update movies" ON movies
    FOR UPDATE USING (true);

CREATE POLICY "Service role can insert ott_availability" ON ott_availability
    FOR INSERT WITH CHECK (true);
CREATE POLICY "Service role can update ott_availability" ON ott_availability
    FOR UPDATE USING (true);

CREATE POLICY "Service role can insert upcoming_ott_releases" ON upcoming_ott_releases
    FOR INSERT WITH CHECK (true);
CREATE POLICY "Service role can update upcoming_ott_releases" ON upcoming_ott_releases
    FOR UPDATE USING (true);
