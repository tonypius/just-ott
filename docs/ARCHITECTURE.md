# JustOTT - System Architecture & Data Flow

## Overview

JustOTT is a serverless web application that aggregates OTT (Over-The-Top) streaming availability information for Bollywood and regional Indian movies. The system uses a multi-source data pipeline combining Wikipedia for movie metadata and news article scraping with LLM extraction for OTT availability data.

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              USER LAYER                                      │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐     │
│  │    Home      │  │   Search     │  │ Movie Detail │  │   Browser    │     │
│  │    Page      │  │   Results    │  │     Page     │  │              │     │
│  └──────────────┘  └──────────────┘  └──────────────┘  └──────────────┘     │
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                            API LAYER (Next.js)                               │
│  ┌────────────────────────────────────────────────────────────────────┐     │
│  │                      API Routes (Serverless)                        │     │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐              │     │
│  │  │ /api/search  │  │ /api/movie/* │  │ /api/cron/*  │              │     │
│  │  │              │  │              │  │              │              │     │
│  │  │ Meilisearch  │  │  Supabase    │  │  Scraper     │              │     │
│  │  │  Query       │  │   Query      │  │  Pipeline    │              │     │
│  │  └──────────────┘  └──────────────┘  └──────────────┘              │     │
│  └────────────────────────────────────────────────────────────────────┘     │
└─────────────────────────────────────────────────────────────────────────────┘
           │                    │                    │
           ▼                    ▼                    ▼
┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐
│   Meilisearch   │  │    Supabase     │  │  External APIs  │
│                 │  │  (PostgreSQL)   │  │                 │
│  • Search Index │  │  • Movies       │  │  • Wikipedia    │
│  • Fast Lookup  │  │  • OTT Info     │  │  • RSS Feeds    │
│  • Typo Tolerant│  │  • Scraped Arts │  │  • News Sites   │
└─────────────────┘  └─────────────────┘  └─────────────────┘
```

## Data Sources

### 1. Wikipedia API (Movie Metadata)

**Purpose**: Primary source for movie details

**Why Wikipedia?**
- Free to use with no commercial restrictions
- Comprehensive movie database
- Well-documented REST API
- No API key required for basic usage
- Rate limit: 200 requests/second

**Endpoints Used**:
```javascript
// Search for movies
GET https://en.wikipedia.org/w/api.php
  ?action=query
  &list=search
  &srsearch={query} film
  &format=json

// Get page HTML (for infobox parsing)
GET https://en.wikipedia.org/api/rest_v1/page/html/{title}

// Get page image
GET https://en.wikipedia.org/w/api.php
  ?action=query
  &prop=pageimages
  &titles={title}
  &pithumbsize=500
```

**Data Extracted**:
- Movie title and original title
- Release year
- Director(s)
- Cast members
- Runtime
- Languages
- Plot synopsis
- Poster image URL
- IMDb ID (from external links)

### 2. News Scraping (OTT Availability)

**Purpose**: Extract OTT platform release information

**Why Scraping?**
- OTT availability data is not available via free APIs
- News articles announce new releases on platforms
- Entertainment sites cover OTT releases regularly
- LLM extraction provides structured data from unstructured text

**News Sources**:
| Source | RSS Feed | Coverage |
|--------|----------|----------|
| Bollywood Hungama | ✓ | Bollywood |
| Filmibeat | ✓ | Bollywood + Regional |
| IndiaGlitz | ✓ | Tamil, Telugu, Malayalam, Kannada |
| Koimoi | ✓ | Bollywood |
| Times of India | ✓ | All |
| Indian Express | ✓ | All |

**Extraction Method**: LLM-powered (z.ai/OpenAI)

---

## Data Pipeline Flow

### Phase 1: Movie Discovery & Ingestion

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         MOVIE DISCOVERY PHASE                              │
└─────────────────────────────────────────────────────────────────────────────┘

  User/Script                      Wikipedia
      │                              │
      │    1. Search Movies         │
      ├────────────────────────────>│
      │                              │
      │    2. List of Results       │
      │<────────────────────────────┤
      │                              │
      │    3. Fetch Details         │
      ├────────────────────────────>│
      │    (for each movie)          │
      │                              │
      │    4. Movie Data            │
      │<────────────────────────────┤
      │                              │
      ▼                              ▼
   ┌─────────┐                   ┌─────────┐
   │ Parse   │                   │ Parse   │
   │ Infobox │                   │ Image   │
   └────┬────┘                   └────┬────┘
        │                             │
        └──────────┬──────────────────┘
                   ▼
          ┌─────────────────┐
          │  Transform to   │
          │  Our Schema     │
          └────────┬────────┘
                   │
                   ▼
          ┌─────────────────┐
          │   Store in      │
          │   Supabase      │
          │   (movies)      │
          └────────┬────────┘
                   │
                   ▼
          ┌─────────────────┐
          │   Index in      │
          │  Meilisearch    │
          └─────────────────┘
```

**Step-by-Step**:

1. **Search Wikipedia**
   ```typescript
   // lib/wikipedia/client.ts
   searchWikipedia(query: string) → WikipediaSearchResponse
   ```
   - Queries Wikipedia API with movie name + "film"
   - Returns list of matching pages

2. **Fetch Movie Details**
   ```typescript
   // lib/wikipedia/client.ts
   transformWikipediaToMovie(title: string) → WikipediaMovieData
   ```
   - Fetches page HTML
   - Parses infobox for structured data
   - Extracts poster image URL
   - Extracts IMDb ID from external links

3. **Transform & Store**
   ```typescript
   // Transformed data structure
   {
     wikipedia_title: "Jawan_(2023_film)",
     title: "Jawan",
     year: 2023,
     director: "Atlee",
     cast: [{ name: "Shah Rukh Khan" }, ...],
     primary_language: "hi",
     plot: "...",
     poster_url: "..."
   }
   ```

4. **Database Insertion**
   ```sql
   INSERT INTO movies (
     wikipedia_title, title, year, director,
     cast, plot, poster_url, primary_language
   ) VALUES (...)
   ```

5. **Search Indexing**
   ```typescript
   // lib/search/meilisearch.ts
   indexMovie(movie, platforms) → void
   ```
   - Creates searchable document
   - Enables fast autocomplete

### Phase 2: OTT Data Collection

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         OTT DATA COLLECTION PHASE                           │
└─────────────────────────────────────────────────────────────────────────────┘

    Schedule                   RSS Feeds                    News Sites
  (Daily 2AM)                    │                            │
       │                         │                            │
       │    1. Fetch RSS         │                            │
       ├────────────────────────>│
       │                         │
       │    2. Recent Articles   │
       │    (20 per source)      │
       │<────────────────────────┤
       │                         │
       │    3. Fetch Full HTML   │
       ├──────────────────────────────────────────────────────>│
       │                                                         │
       │    4. Article Content                                 │
       │<──────────────────────────────────────────────────────┤
       │                                                         │
       ▼                                                         │
  ┌─────────────┐                                              │
  │  Check if   │                                              │
  │  Scraped    │                                              │
  └──────┬──────┘                                              │
         │                                                     │
         │ NO                                                  │
         ├─────────────────────────────────────────────────────┤
         │                                                     │
         ▼                                                     │
  ┌─────────────┐                                              │
  │ Extract with│                                              │
  │ Cheerio     │                                              │
  └──────┬──────┘                                              │
         │                                                     │
         ▼                                                     │
  ┌─────────────────┐                                         │
  │ LLM Extraction  │                                         │
  │ (z.ai/OpenAI)   │                                         │
  └────────┬────────┘                                         │
           │                                                   │
           │    Extracted:                                    │
           │    • Movie titles                                │
           │    • OTT platforms                               │
           │    • Release dates                               │
           │                                                   │
           ▼                                                   │
  ┌─────────────────┐                                         │
  │ Store in        │                                         │
  │ scraped_articles │                                         │
  │ table           │                                         │
  └────────┬────────┘                                         │
           │                                                   │
           ▼                                                   │
  ┌─────────────────┐                                         │
  │ Match Movies    │                                         │
  │ to Database     │                                         │
  │ (by title)      │                                         │
  └────────┬────────┘                                         │
           │                                                   │
           ▼                                                   │
  ┌─────────────────┐                                         │
  │ Update OTT      │                                         │
  │ Availability    │                                         │
  │ Table           │                                         │
  └────────┬────────┘                                         │
           │                                                   │
           ▼                                                   │
  ┌─────────────────┐                                         │
  │ Update          │                                         │
  │ Meilisearch     │                                         │
  │ Index           │                                         │
  └─────────────────┘                                         │
```

**Step-by-Step**:

1. **RSS Feed Fetching**
   ```typescript
   // lib/scraper/orchestrator.ts
   fetchRSSFeed(sourceUrl: string) → Parser.Item[]
   ```
   - Runs daily at 2 AM UTC (via Vercel Cron)
   - Fetches from 6 configured news sources
   - Gets 20 most recent articles per source
   - Total: ~120 articles per day

2. **Article Content Extraction**
   ```typescript
   // lib/scraper/extractors.ts
   extractArticleContent(html: string, url: string) → ParsedArticle
   ```
   - Fetches full HTML from article URL
   - Uses Cheerio to parse HTML
   - Extracts title and article body
   - Handles various site structures

3. **LLM-Powered OTT Extraction**
   ```typescript
   // lib/scraper/extractors.ts
   extractOTTInfoWithLLM(article: ParsedArticle) → ExtractedOTTInfo
   ```
   - Sends article content to LLM (GPT-4o-mini)
   - Prompt engineered for OTT information
   - Returns structured JSON:
   ```json
   {
     "movies": [
       {
         "title": "Movie Name",
         "platform": "netflix",
         "releaseDate": "2024-01-15"
       }
     ],
     "isAboutOTT": true,
     "confidence": 0.9
   }
   ```

4. **Store Extracted Data**
   ```sql
   INSERT INTO scraped_articles (
     url, source_name, title, processed,
     extracted_movies
   ) VALUES (...)
   ```

5. **Match to Movies**
   ```typescript
   // lib/scraper/orchestrator.ts
   matchExtractedMoviesToDatabase()
   ```
   - Searches movies table by title
   - Fuzzy matching for titles
   - Links extracted movies to database records

6. **Update OTT Availability**
   ```sql
   INSERT INTO ott_availability (
     movie_id, platform, is_available,
     source_url, source_name
   ) VALUES (...)
   ON CONFLICT (movie_id, platform) DO UPDATE
   ```

7. **Update Search Index**
   ```typescript
   indexMovie(movie, platforms)
   ```
   - Refreshes Meilisearch with new platform data
   - Search results now show current availability

### Phase 3: User Search & Discovery

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                            USER SEARCH PHASE                                │
└─────────────────────────────────────────────────────────────────────────────┘

    User Browser                    Next.js API                    Meilisearch
         │                              │                              │
         │  1. Type Query               │                              │
         ├─────────────────────────────>│                              │
         │  (debounced 300ms)           │                              │
         │                              │                              │
         │                              │  2. Search Request          │
         │                              ├────────────────────────────>│
         │                              │  q="jawan"                   │
         │                              │  limit=10                    │
         │                              │                              │
         │                              │  3. Movie Results           │
         │                              │<────────────────────────────┤
         │                              │  [{id, title, year, ...}]   │
         │                              │                              │
         │  4. Display Dropdown         │                              │
         │<─────────────────────────────┤                              │
         │  (with posters & badges)     │                              │
         │                              │                              │
         │  5. Click Movie              │                              │
         ├─────────────────────────────>│                              │
         │                              │                              │
         │                              │  6. Fetch Details           │
         │                              ├─────────────────────────────>│ Supabase
         │                              │                              │         │
         │                              │  7. Full Movie Data         │         │
         │                              │<─────────────────────────────┤─────────┤
         │                              │  + OTT Availability         │         │
         │                              │                              │         │
         │  8. Show Movie Page          │                              │         │
         │<─────────────────────────────┤                              │         │
         │  (with platform badges)      │                              │         │
         │                              │                              │         │
```

**Search Flow**:

1. **User Input**
   - User types in search bar
   - Debounced to 300ms (reduces API calls)

2. **API Request**
   ```typescript
   GET /api/search?q=jawan&perPage=10
   ```

3. **Meilisearch Query**
   ```typescript
   // lib/search/meilisearch.ts
   searchMoviesInMeilisearch("jawan", { limit: 10 })
   ```
   - Typo tolerance enabled
   - Searches in `title` and `director` fields
   - Returns < 50ms typically

4. **Results Display**
   - Autocomplete dropdown shows:
     - Movie posters
     - Title and year
     - Platform badges (if available)
     - Rating

5. **Movie Details**
   ```typescript
   GET /api/movie/{id}
   ```
   - Fetches full movie from Supabase
   - Includes OTT availability
   - Shows which platforms stream it now

---

## Backend Services Architecture

### 1. Next.js API Routes (Serverless)

```
app/api/
├── search/
│   └── route.ts          # Search endpoint (Edge runtime)
├── movie/
│   └── [id]/
│       └── route.ts      # Movie details endpoint
└── cron/
    └── daily-sync/
        └── route.ts      # Scraper pipeline trigger
```

**Characteristics**:
- **Serverless**: Spins up on demand
- **Edge-ready**: Can run on Edge for faster responses
- **Stateless**: No server state maintained
- **Auto-scaling**: Handles traffic spikes

### 2. Scraper Service (Batch Process)

**Location**: `/lib/scraper/orchestrator.ts`

**Trigger**: Vercel Cron (`0 2 * * *` = 2 AM UTC daily)

**Process Flow**:
```typescript
// Main orchestrator function
runDailyScrapingPipeline() {
  for (source of NEWS_SOURCES) {
    items = fetchRSSFeed(source.rssUrl)
    for (item of items.slice(0, 20)) {
      if (wasArticleScraped(item.link)) continue
      html = fetchArticleHTML(item.link)
      article = extractArticleContent(html)
      ottInfo = extractOTTInfoWithLLM(article)
      storeScrapedArticle(article, ottInfo)
    }
  }
  matchExtractedMoviesToDatabase()
}
```

**Error Handling**:
- Skips already-scraped articles (idempotent)
- Logs errors without failing entire batch
- Stores error messages in `scraped_articles` table
- Rate limiting between requests (1 second)

### 3. Search Service (Meilisearch)

**Location**: `/lib/search/meilisearch.ts`

**Index Settings**:
```typescript
{
  searchableAttributes: ['title', 'director'],
  filterableAttributes: ['year', 'platforms', 'primary_language', 'genres'],
  sortableAttributes: ['year', 'popularity', 'rating'],
  rankingRules: ['words', 'typo', 'proximity', 'attribute', 'sort', 'exactness'],
  typoTolerance: {
    enabled: true,
    minWordSizeForTypos: { oneTypo: 4, twoTypos: 8 }
  }
}
```

**Document Structure**:
```typescript
{
  id: "uuid",
  title: "Movie Name",
  year: 2024,
  director: ["Director Name"],
  genres: ["Action", "Drama"],
  primary_language: "hi",
  platforms: ["netflix", "prime_video"],  // Array of available platforms
  poster_url: "https://...",
  rating: 8.5,
  popularity: 95.2
}
```

### 4. Database Service (Supabase)

**Connection**: Lazy-loaded client pattern
```typescript
// lib/db/supabase.ts
function getSupabaseClient() {
  if (!supabase) {
    const { url, key } = getEnvVars()
    supabase = createClient(url, key)
  }
  return supabase
}
```

**Key Functions** (`/lib/db/queries.ts`):
- `getMovieById(id)` - Fetch single movie with OTT info
- `searchMovies(query)` - Fallback PostgreSQL search
- `getMoviesByPlatform(platform)` - Browse by platform
- `getMoviesByLanguage(language)` - Browse by language

---

## Data Models

### Movie Entity
```typescript
interface Movie {
  id: string                      // UUID
  wikipedia_title: string         // Primary identifier
  title: string                   // Display title
  year: number                    // Release year
  director?: string               // Director name(s)
  cast?: Array<{                  // Cast members
    name: string
    character?: string
  }>
  genres?: string[]               // Genre tags
  plot?: string                   // Synopsis
  poster_url?: string             // Image URL
  primary_language: LanguageCode  // Main language
  runtime?: number                // Minutes
}
```

### OTT Availability Entity
```typescript
interface OttAvailability {
  id: string
  movie_id: string                // FK to movies
  platform: OttPlatformKey        // netflix, prime_video, etc.
  is_available: boolean           // Currently streaming?
  available_since?: Date          // When it was added
  source_url?: string             // News article URL
  source_name?: string            // Source website
}
```

### Scraped Article Entity
```typescript
interface ScrapedArticle {
  url: string                     // Article URL (unique)
  source_name: string             // Website name
  title: string                   // Article title
  published_date?: Date           // Publication date
  processed: boolean              // Extraction success
  extracted_movies?: Array<{      // LLM extracted data
    title: string
    platform: OttPlatformKey
    release_date?: Date
  }>
  error_message?: string          // If processing failed
}
```

---

## Cron Job Schedule

### Vercel Cron Configuration

```json
{
  "crons": [
    {
      "path": "/api/cron/daily-sync",
      "schedule": "0 2 * * *"
    }
  ]
}
```

**Schedule**: Daily at 2 AM UTC
- **India Time**: 7:30 AM IST (approx)
- **Reasons**: Low traffic period, fresh articles from morning news

### Cron Security

```typescript
// Verification in API route
function verifyCronSecret(request: NextRequest): boolean {
  const cronSecret = process.env.CON_SECRET
  const authHeader = request.headers.get('authorization')
  const secretParam = new URL(request.url).searchParams.get('secret')

  return authHeader === `Bearer ${cronSecret}` ||
         secretParam === cronSecret
}
```

**Protection**:
- Bearer token in Authorization header
- Query parameter for Vercel Cron
- Fails with 401 if secret doesn't match

---

## Performance Optimizations

### 1. Search Performance
- **Meilisearch**: Sub-50ms response times
- **Edge Runtime**: Search runs on global Edge network
- **Debouncing**: 300ms delay reduces API calls by 70%

### 2. Scraping Efficiency
- **Deduplication**: Skip already-scraped articles
- **Rate Limiting**: 1 second delay between requests
- **Batching**: Process 20 articles per source max
- **Idempotent**: Can safely re-run if failed

### 3. Database Indexes
```sql
-- Critical indexes
CREATE INDEX idx_movies_wikipedia ON movies(wikipedia_title);
CREATE INDEX idx_ott_movie_platform ON ott_availability(movie_id, platform);
CREATE INDEX idx_scraped_articles_url ON scraped_articles(url);
CREATE INDEX idx_scraped_articles_processed ON scraped_articles(processed);
```

### 4. Lazy Loading
```typescript
// Environment-dependent modules
const { searchMovies } = await import('./search')
// Only loads when function is called, not at build time
```

---

## Monitoring & Observability

### Logging Strategy

```typescript
// Structured logging throughout pipeline
console.log(`📰 Processing ${source.name}...`)
console.log(`  ✅ Processed ${stats.processedArticles} articles`)
console.error(`❌ Error processing ${url}:`, error)
```

### Metrics Tracked

**Scraper Pipeline**:
- Total articles fetched
- Articles successfully processed
- Articles with OTT information
- Failed extractions
- Processing time

**Database Stats**:
- Total movies
- Movies with OTT availability
- Platform breakdown
- Language breakdown

### Error Tracking

```typescript
// Stored in scraped_articles table
{
  url: "article_url",
  error_message: "Failed to fetch HTML: 404",
  processed: false
}
```

---

## Scalability Considerations

### Current Architecture Limits

| Component | Current Limit | Scaling Approach |
|-----------|---------------|------------------|
| Vercel Serverless | 1000 executions | → Supabase Edge Functions |
| Meilisearch (Docker) | 10K requests/day | → Meilisearch Cloud |
| Supabase Free Tier | 500MB DB | → Paid tier |
| LLM API | Variable | → Batch processing |

### Horizontal Scaling

If needed, can migrate to:
- **Queue-based processing**: RabbitMQ/Redis Queue
- **Worker nodes**: Separate scraper servers
- **Distributed scraping**: Multiple workers in parallel

---

## Security Considerations

### API Key Protection
```typescript
// Server-side only
const apiKey = process.env.ZAI_API_KEY  // Never exposed to client
```

### Row Level Security (RLS)
```sql
-- Public can read
CREATE POLICY "Public read" ON movies FOR SELECT USING (true);

-- Service role can write
CREATE POLICY "Service write" ON movies FOR INSERT WITH CHECK (true);
```

### Input Validation
```typescript
// Validate search query
if (query.length < 2) {
  return { hits: [], found: 0 }
}
```

---

## Future Architecture Improvements

1. **Real-time Updates**
   - WebSocket connections for instant OTT updates
   - Server-Sent Events (SSE) for progress tracking

2. **Distributed Scraping**
   - Message queue (RabbitMQ/Redis)
   - Multiple worker processes
   - Parallel article processing

3. **Caching Layer**
   - Redis for frequent queries
   - CDN for static assets
   - Response caching on Edge

4. **Machine Learning**
   - Better movie matching algorithms
   - Popularity prediction
   - Recommendation engine

---

## Summary

JustOTT uses a **multi-layered architecture**:

1. **Presentation**: Next.js 14 with shadcn/ui
2. **API**: Serverless functions on Vercel
3. **Search**: Meilisearch for fast autocomplete
4. **Database**: Supabase PostgreSQL
5. **Data Pipeline**: Daily scraper with LLM extraction
6. **Sources**: Wikipedia (metadata) + News sites (OTT info)

**Data Flow**: Wikipedia → Movies Table → Meilisearch ← OTT Table ← Scraper ← News Articles

**Batch Process**: Daily cron job scrapes 120 articles, extracts OTT info with LLM, matches to movies, updates availability, refreshes search index.
