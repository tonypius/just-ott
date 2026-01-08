# JustOTT - Developer Quick Reference

## Quick Start Commands

```bash
# Install dependencies
npm install

# Start Meilisearch (Docker)
docker-compose up -d

# Start development server
npm run dev

# Type checking
npm run type-check

# Production build
npm run build

# Run tests (when implemented)
npm run test
```

## Project Structure Overview

```
justott/
├── app/                        # Next.js App Router
│   ├── (main)/                 # Main website pages
│   │   ├── layout.tsx          # Root layout
│   │   ├── page.tsx            # Home page
│   │   ├── search/             # Search results page
│   │   └── movie/[id]/         # Dynamic movie detail page
│   └── api/                    # API endpoints
│       ├── search/route.ts     # Search endpoint
│       ├── movie/[id]/route.ts # Movie detail endpoint
│       └── cron/daily-sync/    # Scraper trigger
│
├── components/                 # React components
│   ├── search/                 # Search-related components
│   │   ├── SearchBar.tsx       # Autocomplete search
│   │   └── SearchBarWrapper.tsx # Suspense wrapper
│   ├── movie/                  # Movie-related components
│   │   ├── MovieCard.tsx       # Movie card display
│   │   ├── MovieDetails.tsx    # Full movie details
│   │   └── PlatformBadge.tsx   # Platform badge with colors
│   └── ui/                     # shadcn/ui base components
│       ├── button.tsx
│       ├── input.tsx
│       └── badge.tsx
│
├── lib/                        # Core business logic
│   ├── wikipedia/              # Wikipedia API integration
│   │   ├── client.ts           # API client & parser
│   │   ├── types.ts            # TypeScript types
│   │   └── index.ts            # Exports
│   ├── scraper/                # News scraper
│   │   ├── orchestrator.ts     # Main pipeline
│   │   ├── sources.ts          # RSS feed configs
│   │   ├── extractors.ts       # LLM & rule extraction
│   │   └── types.ts            # TypeScript types
│   ├── search/                 # Meilisearch client
│   │   ├── meilisearch.ts      # Search client
│   │   ├── queries.ts          # Search queries
│   │   └── index.ts            # Exports
│   ├── db/                     # Database layer
│   │   ├── supabase.ts         # Client setup
│   │   ├── queries.ts          # DB queries
│   │   └── schema.ts           # Schema types
│   └── utils/                  # Utilities
│       ├── constants.ts        # OTT platform configs
│       └── cn.ts               # Class name utility
│
├── supabase/migrations/        # Database migrations
│   ├── 001_initial_schema.sql  # Base tables
│   └── 002_add_wikipedia_and_scraper_schema.sql
│
├── types/                      # Global TypeScript types
│   └── index.ts                # Shared interfaces
│
├── public/                     # Static assets
├── docs/                       # Documentation (this folder)
├── docker-compose.yml          # Meilisearch setup
├── next.config.js              # Next.js config
├── tailwind.config.ts          # Tailwind config
└── package.json                # Dependencies
```

## Key Files Explained

### Wikipedia Client (`lib/wikipedia/client.ts`)

**Purpose**: Fetch and parse movie data from Wikipedia

**Key Functions**:
```typescript
// Search for movies by name
searchWikipedia(query: string, limit: number): Promise<WikipediaSearchResponse>

// Get page HTML for parsing
getPageHtml(title: string): Promise<string>

// Parse film infobox from HTML
parseFilmInfobox(title: string): Promise<Partial<WikipediaFilmInfobox>>

// Transform Wikipedia data to our schema
transformWikipediaToMovie(title: string): Promise<WikipediaMovieData | null>

// Extract poster image
getPageImage(title: string): Promise<string | null>

// Extract IMDb ID from external links
extractImdbId(title: string): Promise<string | null>
```

### Scraper Orchestrator (`lib/scraper/orchestrator.ts`)

**Purpose**: Run the daily OTT scraping pipeline

**Key Functions**:
```typescript
// Fetch RSS feed items
fetchRSSFeed(sourceUrl: string): Promise<Parser.Item[]>

// Fetch article HTML
fetchArticleHTML(url: string): Promise<string | null>

// Process single article
processArticle(url: string, sourceName: string): Promise<ScrapingResult>

// Main pipeline function
runDailyScrapingPipeline(options): Promise<ScrapingStats>

// Match extracted movies to database
matchExtractedMoviesToDatabase(): Promise<MatchStats>
```

### Meilisearch Client (`lib/search/meilisearch.ts`)

**Purpose**: Fast search with typo tolerance

**Key Functions**:
```typescript
// Search movies
searchMoviesInMeilisearch(query: string, options): Promise<SearchResults>

// Index single movie
indexMovie(movie: Movie, platforms: OttPlatformKey[]): Promise<void>

// Bulk index movies
indexMovies(moviesWithPlatforms: Array<...>): Promise<void>

// Create filter string
createFilter(filters: FilterOptions): string
```

### Database Queries (`lib/db/queries.ts`)

**Purpose**: Supabase database operations

**Key Functions**:
```typescript
// Get movie by ID
getMovieById(id: string): Promise<Movie>

// Get movies by year
getMoviesByYear(year: number, limit?: number): Promise<Movie[]>

// Get movies by platform
getMoviesByPlatform(platform: string): Promise<Movie[]>

// Search movies (PostgreSQL fallback)
searchMovies(query: string, limit?: number): Promise<Movie[]>
```

## API Endpoints Reference

### Search Endpoint
```
GET /api/search
```

**Query Params**:
- `q` (required): Search query
- `page`: Page number (default: 1)
- `perPage`: Results per page (default: 20)
- `platforms`: Filter by platforms (comma-separated)
- `languages`: Filter by languages (comma-separated)
- `genres`: Filter by genres (comma-separated)
- `year`: Filter by year
- `minRating`: Minimum rating
- `sortBy`: Sort field

**Example**:
```bash
GET /api/search?q=jawan&platforms=netflix,prime&year=2023
```

### Movie Details Endpoint
```
GET /api/movie/[id]
```

**Params**:
- `id`: Movie UUID

**Response**:
```json
{
  "movie": {
    "id": "uuid",
    "title": "Jawan",
    "year": 2023,
    "plot": "...",
    "director": "Atlee",
    "cast": [...],
    "ott_availability": [
      {
        "platform": "netflix",
        "is_available": true,
        "available_since": "2023-09-02"
      }
    ]
  }
}
```

### Cron Endpoint
```
GET /api/cron/daily-sync?secret={CRON_SECRET}
```

**Authentication**: Requires `CRON_SECRET` env var

**Response**:
```json
{
  "success": true,
  "scraping": {
    "totalArticles": 100,
    "processedArticles": 50,
    "successfulExtractions": 25
  }
}
```

## Database Tables Reference

### movies
| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| wikipedia_title | string | Wikipedia page title (unique) |
| title | string | Display title |
| year | integer | Release year |
| director | string | Director name |
| cast | JSONB | Cast array |
| genres | string[] | Genre tags |
| plot | text | Synopsis |
| poster_url | string | Image URL |
| primary_language | enum | Main language code |

### ott_availability
| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| movie_id | UUID | FK to movies |
| platform | enum | OTT platform |
| is_available | boolean | Currently streaming? |
| available_since | date | When added |
| source_url | string | News article URL |
| source_name | string | Source website |

### scraped_articles
| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| url | string | Article URL (unique) |
| source_name | string | Website name |
| title | string | Article title |
| processed | boolean | Extraction success |
| extracted_movies | JSONB | LLM extracted data |
| error_message | text | Error if failed |

## OTT Platform Enum Values

```typescript
type OttPlatformKey =
  | 'netflix'
  | 'prime_video'
  | 'disney_plus'
  | 'hotstar'
  | 'sonyliv'
  | 'zee5'
  | 'mx_player'
  | 'jiocinema'
  | 'aha_video'
  | 'manorama_max'
  | 'sun_nxt'
  | 'voot'
  | 'eros_now'
```

## Language Code Values

```typescript
type LanguageCode =
  | 'hi'  // Hindi
  | 'ta'  // Tamil
  | 'te'  // Telugu
  | 'ml'  // Malayalam
  | 'kn'  // Kannada
  | 'en'  // English
  | 'pa'  // Punjabi
  | 'mr'  // Marathi
  | 'gu'  // Gujarati
  | 'bn'  // Bengali
```

## Environment Variables

```env
# Supabase
SUPABASE_URL=https://*.supabase.co
SUPABASE_ANON_KEY=eyJhbGci...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGci...

# Meilisearch
MEILISEARCH_HOST=http://localhost:7700
MEILISEARCH_MASTER_KEY=your_master_key

# z.ai / OpenAI
ZAI_API_KEY=sk-...
ZAI_API_URL=https://api.openai.com/v1
ZAI_MODEL=gpt-4o-mini

# Cron Security
CRON_SECRET=random_secret_string

# App Config
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

## Common Tasks

### Add a New Movie Manually

```sql
INSERT INTO movies (
  wikipedia_title, title, year, director,
  primary_language, plot, poster_url
) VALUES (
  'My_Movie_(2024_film)',
  'My Movie',
  2024,
  'Director Name',
  'hi',
  'Movie plot...',
  'https://example.com/poster.jpg'
);
```

### Trigger Scraper Manually

```bash
curl -X POST http://localhost:3000/api/cron/daily-sync \
  -H "Authorization: Bearer YOUR_CRON_SECRET"
```

### Test Search Endpoint

```bash
curl "http://localhost:3000/api/search?q=jawan&perPage=5"
```

### Check Meilisearch Index

```bash
# Install Meilisearch HTTP client
npm install -g meilisearch-http

# Get index stats
meilisearch get-index --index movies --host http://localhost:7700 --master-key YOUR_KEY
```

### Run Database Migration

```sql
-- Copy content from migration file
-- Paste in Supabase SQL Editor
-- Execute
```

## Debugging Tips

### Enable Debug Logging

```typescript
// Add to any file
console.log('Debug:', { variable })
```

### Check Scraping Results

```sql
-- View recent scraped articles
SELECT * FROM scraped_articles
ORDER BY scraped_at DESC
LIMIT 10;

-- View extraction errors
SELECT url, error_message
FROM scraped_articles
WHERE processed = false;
```

### Monitor Meilisearch

```bash
# View logs
docker logs -f justott-meilisearch

# Check stats
curl http://localhost:7700/stats
```

### Test LLM Extraction

```typescript
// Test scraper orchestrator
import { processArticle } from '@/lib/scraper'

const result = await processArticle(
  'https://example.com/article',
  'Bollywood Hungama'
)
console.log(result)
```

## Type Safety

### Key Types to Import

```typescript
// Movie types
import type { Movie, MovieSearchResult } from '@/types'

// OTT types
import type { OttAvailability, OttPlatformKey } from '@/types'

// Scraper types
import type { ScrapingResult, ExtractedOTTInfo } from '@/lib/scraper'

// Wikipedia types
import type { WikipediaMovieData } from '@/lib/wikipedia'
```

### Type Guards

```typescript
// Check if platform is valid
function isValidPlatform(platform: string): platform is OttPlatformKey {
  return ['netflix', 'prime_video', ...].includes(platform)
}

// Check if movie has OTT data
function hasOTTData(movie: Movie): movie is Movie & { ott_availability: OttAvailability[] } {
  return Array.isArray((movie as any).ott_availability)
}
```

## Performance Optimization

### Meilisearch Settings

```typescript
// Update these in production
await index.updateSettings({
  typoTolerance: {
    enabled: true,
    minWordSizeForTypos: { oneTypo: 4, twoTypos: 8 }
  },
  pagination: {
    maxTotalHits: 5000  // Limit search results
  }
})
```

### Database Indexes

```sql
-- Add custom index if needed
CREATE INDEX idx_custom_index ON movies(column_name);
```

### API Response Caching

```typescript
// Add to API routes
export const revalidate = 300  // Cache for 5 minutes
```

## Testing

### Unit Tests (Coming Soon)

```typescript
// Example test structure
describe('Wikipedia Client', () => {
  it('should search for movies', async () => {
    const results = await searchWikipedia('Dangal')
    expect(results.query.search.length).toBeGreaterThan(0)
  })
})
```

### Integration Tests (Coming Soon)

```typescript
// Test full flow
describe('Scraper Pipeline', () => {
  it('should process article and update DB', async () => {
    const result = await processArticle(mockUrl, mockSource)
    expect(result.success).toBe(true)
  })
})
```

## Deployment Checklist

- [ ] Set all environment variables
- [ ] Run database migrations
- [ ] Start Meilisearch (or use cloud)
- [ ] Test search endpoint
- [ ] Test scraper endpoint
- [ ] Configure cron job
- [ ] Set up monitoring
- [ ] Enable error tracking

## Useful Resources

- **Next.js Docs**: https://nextjs.org/docs
- **Supabase Docs**: https://supabase.com/docs
- **Meilisearch Docs**: https://docs.meilisearch.com
- **Wikipedia API**: https://en.wikipedia.org/api/rest_v1/
- **Cheerio Docs**: https://cheerio.js.org/

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Meilisearch not connecting | Check Docker is running, verify MEILISEARCH_HOST |
| Scraper returns no results | Check ZAI_API_KEY is set, test RSS feeds manually |
| Search slow | Verify Meilisearch is running, check network latency |
| Database query fails | Check RLS policies, verify API keys |
| Build errors | Run `npm run type-check`, check for missing env vars |

---

**For detailed architecture and data flow, see [ARCHITECTURE.md](./ARCHITECTURE.md) and [DATA_FLOW.md](./DATA_FLOW.md)**
