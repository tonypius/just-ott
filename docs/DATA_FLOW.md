# JustOTT - Data Flow & Sequence Diagrams

## Complete Data Lifecycle

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                           JUSTOTT DATA LIFECYCLE                               │
└─────────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────────┐
│  EXTERNAL SOURCES                                                               │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐       │
│  │  Wikipedia   │  │  RSS Feeds   │  │  News Sites  │  │  z.ai/OpenAI │       │
│  │     API      │  │  (6 sources) │  │   (HTML)     │  │     API      │       │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘       │
└─────────┼──────────────────┼──────────────────┼──────────────────┼───────────────┘
          │                  │                  │                  │
          │                  │                  │                  │
┌─────────┼──────────────────┼──────────────────┼──────────────────┼───────────────┐
│  DATA   │    INGESTION     │    EXTRACTION    │    PROCESSING    │    ENRICHMENT  │
│  PIPE   ▼                  ▼                  ▼                  ▼               │
│  LINE   ┌──────────────────────────────────────────────────────────────────┐     │
│         │                    API Routes (Serverless)                        │     │
│         │  ┌────────────────┐  ┌────────────────┐  ┌────────────────┐       │     │
│         │  │ Wikipedia      │  │   RSS Parser   │  │   Article      │       │     │
│         │  │   Client       │  │   (rss-parser) │  │   Fetcher      │       │     │
│         │  └────────┬───────┘  └────────┬───────┘  └────────┬───────┘       │     │
│         │           │                   │                   │               │     │
│         │           ▼                   ▼                   ▼               │     │
│         │  ┌────────────────┐  ┌────────────────┐  ┌────────────────┐       │     │
│         │  │   Infobox      │  │   Content      │  │   LLM Call     │       │     │
│         │  │   Parser       │  │   Extractor    │  │   (z.ai)       │       │     │
│         │  │  (Cheerio)     │  │   (Cheerio)    │  │                │       │     │
│         │  └────────┬───────┘  └────────┬───────┘  └────────┬───────┘       │     │
│         │           │                   │                   │               │     │
│         │           └───────────────────┴───────────────────┘               │     │
│         │                              │                                  │     │
│         └──────────────────────────────┼──────────────────────────────────┘     │
│                                        ▼                                         │
└─────────────────────────────────────────────────────────────────────────────────┘
                                         │
                                         ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│  STORAGE                                                                        │
│  ┌─────────────────────────────────────────────────────────────────────────┐   │
│  │                         Supabase PostgreSQL                              │   │
│  │  ┌────────────┐  ┌────────────┐  ┌────────────┐  ┌────────────┐       │   │
│  │  │  movies    │  │   ott_     │  │  scraped_  │  │  search_   │       │   │
│  │  │            │  │availability│  │  articles  │  │  queries   │       │   │
│  │  └────────────┘  └────────────┘  └────────────┘  └────────────┘       │   │
│  └─────────────────────────────────────────────────────────────────────────┘   │
│                                      │                                          │
│                                      ▼                                          │
│  ┌─────────────────────────────────────────────────────────────────────────┐   │
│  │                         Meilisearch                                      │   │
│  │  ┌──────────────────────────────────────────────────────────────────┐   │   │
│  │  │  movies Index                                                    │   │   │
│  │  │  • title, year, director, genres, platforms, poster_url         │   │   │
│  │  │  • Typo tolerance, fuzzy matching                                │   │   │
│  │  └──────────────────────────────────────────────────────────────────┘   │   │
│  └─────────────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────────────┘
                                         │
                                         ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│  CLIENT                                                                        │
│  ┌────────────┐  ┌────────────┐  ┌────────────┐  ┌────────────┐               │
│  │    Home    │  │   Search   │  │  Movie     │  │  Browser   │               │
│  │    Page    │  │  Results   │  │  Details   │  │            │               │
│  └────────────┘  └────────────┘  └────────────┘  └────────────┘               │
└─────────────────────────────────────────────────────────────────────────────────┘
```

---

## Sequence 1: Movie Discovery & Indexing

**Trigger**: Manual script or initial seed

```mermaid
sequenceDiagram
    participant Script as Seed Script
    participant Wiki as Wikipedia API
    participant Parser as Infobox Parser
    participant DB as Supabase
    participant Search as Meilisearch

    Script->>Wiki: 1. searchWikipedia("Dangal film")
    Wiki-->>Script: 2. List of movie pages

    loop For each movie
        Script->>Wiki: 3. getPageHtml("Dangal_(2016_film)")
        Wiki-->>Script: 4. HTML content

        Script->>Parser: 5. Parse film infobox
        Parser-->>Script: 6. Extracted data
        Note over Parser:
            title: "Dangal"
            year: 2016
            director: "Nitesh Tiwari"
            cast: [{name: "Aamir Khan"}]
            runtime: 161
            languages: ["Hindi"]

        Script->>DB: 7. INSERT INTO movies
        DB-->>Script: 8. Movie ID (UUID)

        Script->>Search: 9. indexMovie(movie, platforms=[])
        Search-->>Script: 10. Indexed successfully
    end
```

**Code Flow**:
```typescript
// 1. Search for movies
const results = await searchWikipedia("Dangal film")

// 2. For each result, fetch and parse
for (const result of results) {
  const movieData = await transformWikipediaToMovie(result.title)

  // 3. Store in database
  const { data: movie } = await supabase
    .from('movies')
    .insert(movieData)
    .select()
    .single()

  // 4. Index in Meilisearch
  await indexMovie(movie, [])
}
```

---

## Sequence 2: Daily OTT Scraping Pipeline

**Trigger**: Vercel Cron (daily at 2 AM UTC)

```mermaid
sequenceDiagram
    participant Cron as Vercel Cron
    participant API as /api/cron/daily-sync
    participant RSS as RSS Feeds
    participant Site as News Sites
    participant LLM as z.ai/OpenAI
    participant DB as Supabase
    participant Search as Meilisearch

    Cron->>API: 1. GET /api/cron/daily-sync?secret=XXX
    API-->>Cron: 2. 200 OK (async processing)

    loop For each news source (6 total)
        API->>RSS: 3. fetchRSSFeed(source.url)
        RSS-->>API: 4. 20 recent articles

        loop For each article
            API->>DB: 5. Check if already scraped
            DB-->>API: 6. Not scraped

            API->>Site: 7. fetchArticleHTML(article.url)
            Site-->>API: 8. Full HTML content

            API->>API: 9. extractArticleContent(html)
            API-->>API: 10. Title + Article text

            API->>LLM: 11. extractOTTInfoWithLLM(article)
            Note over API,LLM:
                Prompt: "Extract OTT info from this article..."
                Response: {
                  movies: [
                    {title: "Jawan", platform: "netflix"}
                  ],
                  isAboutOTT: true,
                  confidence: 0.9
                }
            LLM-->>API: 12. Extracted OTT data

            API->>DB: 13. INSERT scraped_article
            API->>DB: 14. Check for matching movie title
            DB-->>API: 15. Movie found (or null)

            alt Movie found
                API->>DB: 16. UPDATE ott_availability
                API->>Search: 17. Re-index movie with platforms
            end
        end
    end

    API-->>Cron: 18. Summary: {processed: 50, extracted: 25}
```

**Detailed Steps**:

```typescript
// 1. Fetch RSS feed
const feed = await parser.parseURL('https://www.bollywoodhungama.com/feed/')
const items = feed.items.slice(0, 20)  // Get 20 most recent

// 2. For each article
for (const item of items) {
  // Check if already processed
  const { data: existing } = await supabase
    .from('scraped_articles')
    .select('url')
    .eq('url', item.link)
    .single()

  if (existing) continue  // Skip if already scraped

  // Fetch HTML
  const html = await fetch(item.link).then(r => r.text())

  // Extract content
  const article = await extractArticleContent(html, item.link)
  // Returns: {title, content, source, url}

  // LLM extraction
  const ottInfo = await extractOTTInfoWithLLM(article)
  // Returns: {movies: [{title, platform, releaseDate}], isAboutOTT}

  // Store scraped article
  await supabase.from('scraped_articles').insert({
    url: item.link,
    source_name: 'Bollywood Hungama',
    title: article.title,
    processed: true,
    extracted_movies: ottInfo.movies
  })

  // Match to movies and update OTT availability
  for (const extracted of ottInfo.movies) {
    // Find movie by title
    const { data: movie } = await supabase
      .from('movies')
      .select('id')
      .ilike('title', `%${extracted.title}%`)
      .single()

    if (movie) {
      // Update or insert OTT availability
      await supabase.from('ott_availability').upsert({
        movie_id: movie.id,
        platform: extracted.platform,
        is_available: true,
        source_url: item.link,
        source_name: 'Bollywood Hungama'
      })

      // Refresh search index
      await indexMovie(movie, [extracted.platform])
    }
  }
}
```

---

## Sequence 3: User Search Flow

**Trigger**: User types in search box

```mermaid
sequenceDiagram
    participant User as Browser
    participant UI as SearchBar
    participant API as /api/search
    participant Search as Meilisearch
    participant DB as Supabase

    User->>UI: 1. Type "jaw" (debounced 300ms)
    UI->>UI: 2. Wait for debounce

    UI->>API: 3. GET /api/search?q=jaw&perPage=10

    API->>Search: 4. search("jaw", {limit: 10})
    Search->>Search: 5. Fuzzy matching with typo tolerance
    Search-->>API: 6. Hits: [
        {title: "Jawan", year: 2023, platforms: ["netflix"]},
        {title: "Jawan", year: 1987}
    ]

    API-->>UI: 7. {hits: [...], found: 2}

    UI->>UI: 8. Render dropdown
    Note over UI:
        ┌─────────────────────────┐
        │ Jawan (2023)            │
        │ [Netflix] ★ 8.5         │
        ├─────────────────────────┤
        │ Jawan (1987)            │
        │ [No streaming info]     │
        └─────────────────────────┘
```

**API Response**:
```typescript
// GET /api/search?q=jaw&perPage=10
{
  "hits": [
    {
      "document": {
        "id": "uuid-123",
        "title": "Jawan",
        "year": 2023,
        "director": ["Atlee"],
        "genres": ["Action", "Thriller"],
        "primary_language": "hi",
        "platforms": ["netflix"],
        "poster_url": "https://...",
        "rating": 8.5
      }
    }
  ],
  "found": 2,
  "page": 1,
  "totalPages": 1
}
```

---

## Sequence 4: Movie Details View

**Trigger**: User clicks a movie from search

```mermaid
sequenceDiagram
    participant User as Browser
    participant Page as /movie/[id]
    participant API as /api/movie/[id]
    participant DB as Supabase

    User->>Page: 1. Navigate to /movie/uuid-123
    Page->>Page: 2. Server Component fetch

    Page->>API: 3. GET /api/movie/uuid-123

    API->>DB: 4. SELECT * FROM movies WHERE id = uuid-123
    DB-->>API: 5. Movie data

    API->>DB: 6. SELECT * FROM ott_availability WHERE movie_id = uuid-123
    DB-->>API: 7. OTT platforms

    API-->>Page: 8. {
        movie: {
            title: "Jawan",
            year: 2023,
            plot: "...",
            director: "Atlee",
            cast: [...],
            ott_availability: [
                {platform: "netflix", is_available: true, available_since: "2023-09-02"}
            ]
        }
    }

    Page->>Page: 9. Render with metadata

    Page-->>User: 10. Display movie page
    Note over Page:
        ┌─────────────────────────────────────┐
        │  Jawan (2023)                        │
        │  ★ 8.5 • 2023 • Action, Thriller     │
        │  Director: Atlee                     │
        │                                      │
        │  [Netflix] Available since Sep 2     │
        │                                      │
        │  Plot: ...                           │
        │  Cast: Shah Rukh Khan, ...           │
        └─────────────────────────────────────┘
```

---

## Data Transformation Pipeline

### Wikipedia → Our Schema

```typescript
// Input: Wikipedia HTML page
"Wikipedia/Jawan_(2023_film)"
  ├── Infobox: "Jawan"
  ├── Director: "[[Atlee]]"
  ├── Starring: "[[Shah Rukh Khan]], [[Nayanthara]], ..."
  ├── Release date: "7 September 2023"
  └── Running time: "165 minutes"

// Transformation Process
┌─────────────────────────────────────────────────────────────┐
│  1. Parse Infobox                                            │
│     • Extract structured fields from HTML tables             │
│     • Parse Wikipedia internal links                         │
├─────────────────────────────────────────────────────────────┤
│  2. Normalize Data                                           │
│     • Clean title (remove "(film)", year suffixes)           │
│     • Parse date strings to Date objects                     │
│     • Convert runtime to minutes                             │
│     • Map languages to ISO codes                             │
├─────────────────────────────────────────────────────────────┤
│  3. Enrich Data                                              │
│     • Extract IMDb ID from external links                    │
│     • Fetch poster image URL                                 │
│     • Get page summary/extract                               │
├─────────────────────────────────────────────────────────────┤
│  4. Cast to Schema                                           │
│     • Match types to TypeScript interfaces                   │
│     • Set default values                                     │
│     • Validate required fields                               │
└─────────────────────────────────────────────────────────────┘

// Output: Our Movie Schema
{
  wikipedia_title: "Jawan_(2023_film)",
  title: "Jawan",
  year: 2023,
  director: "Atlee",
  cast: [
    {name: "Shah Rukh Khan"},
    {name: "Nayanthara"}
  ],
  runtime: 165,
  primary_language: "hi",
  languages: ["hi", "ta"],
  imdb_id: "tt9876282"
}
```

### News Article → OTT Availability

```typescript
// Input: News Article HTML
<div class="article">
  <h1>Jawan to stream on Netflix after theatrical run</h1>
  <p>According to sources, the Shah Rukh Khan starrer
     Jawan will be available on Netflix from December 2023.
     The satellite rights have been acquired by Zee5...</p>
</div>

// LLM Extraction Prompt
┌─────────────────────────────────────────────────────────────┐
│  "Extract OTT streaming information from this article.      │
│                                                             │
│   Title: Jawan to stream on Netflix...                      │
│   Content: According to sources, the Shah Rukh Khan...      │
│                                                             │
│   Return JSON:                                              │
│   {                                                         │
│     movies: [                                               │
│       {                                                     │
│         title: \"Movie Name\",                              │
│         platform: \"netflix|prime|...\",                    │
│         releaseDate: \"YYYY-MM-DD\"                         │
│       }                                                     │
│     ],                                                      │
│     isAboutOTT: true/false,                                 │
│     confidence: 0.0-1.0                                     │
│   }"                                                        │
└─────────────────────────────────────────────────────────────┘

// LLM Output
{
  "movies": [
    {
      "title": "Jawan",
      "platform": "netflix",
      "releaseDate": "2023-12-01"
    },
    {
      "title": "Jawan",
      "platform": "zee5",
      "releaseDate": "2024-01-15"
    }
  ],
  "isAboutOTT": true,
  "confidence": 0.95
}

// Processing
┌─────────────────────────────────────────────────────────────┐
│  1. Validate Platform                                        │
│     • Map "netflix" → OttPlatformKey.netflix                 │
│     • Reject invalid platforms                               │
├─────────────────────────────────────────────────────────────┤
│  2. Match to Movies                                          │
│     • Search movies table by title                           │
│     • Fuzzy match with ILIKE                                 │
│     • Use confidence threshold                               │
├─────────────────────────────────────────────────────────────┤
│  3. Update Availability                                      │
│     • INSERT or UPDATE ott_availability                      │
│     • Set is_available = true                                │
│     • Store source_url for provenance                        │
├─────────────────────────────────────────────────────────────┤
│  4. Refresh Search                                           │
│     • Re-index movie in Meilisearch                          │
│     • Update platforms array                                 │
└─────────────────────────────────────────────────────────────┘

// Database State
movies:
  id: uuid-123, title: "Jawan", ...

ott_availability:
  - movie_id: uuid-123, platform: netflix, is_available: true
  - movie_id: uuid-123, platform: zee5, is_available: true

scraped_articles:
  - url: "https://...", title: "Jawan to stream...", processed: true
```

---

## Batch Process States

### Scraper Job State Machine

```
┌─────────────┐
│   PENDING   │  ← Scheduled (cron trigger)
└──────┬──────┘
       │
       ▼
┌─────────────┐
│  RUNNING    │  ← Processing articles
└──────┬──────┘
       │
       ├─── Success ──→ ┌─────────────┐
       │                │ COMPLETED   │
       │                └─────────────┘
       │
       ├─── Partial ────→ ┌─────────────┐
       │                │ PARTIAL     │  (some failed)
       │                └─────────────┘
       │
       └─── Failure ────→ ┌─────────────┐
                        │   FAILED    │  ← Retry next day
                        └─────────────┘
```

### Article Processing States

```sql
-- scraped_articles table
processed BOOLEAN
error_message TEXT

-- Possible states:
-- 1. processed = NULL, error_message = NULL  → Pending/Not scraped
-- 2. processed = TRUE, error_message = NULL  → Success
-- 3. processed = FALSE, error_message = "..." → Failed
```

---

## Performance Metrics

### Typical Response Times

| Operation | Time | Notes |
|-----------|------|-------|
| Search autocomplete | 30-50ms | Meilisearch on Edge |
| Movie details fetch | 100-200ms | Supabase query |
| Article HTML fetch | 500-2000ms | Depends on site |
| LLM extraction | 2000-5000ms | z.ai/OpenAI API |
| Full scraping cycle | 5-15 minutes | 120 articles |

### Daily Processing Volume

```
Per Day:
├── RSS Feeds Fetched: 6 sources
├── Articles Fetched: ~120 (20 per source)
├── HTML Pages Scraped: ~120
├── LLM API Calls: ~120
├── Movies Matched: ~20-40
├── OTT Records Updated: ~30-60
└── Processing Time: 5-15 minutes

Monthly:
├── Articles Processed: ~3,600
├── LLM API Calls: ~3,600
├── Cost (GPT-4o-mini): ~$0.10-0.30
└── Database Writes: ~200,000
```

---

## Error Handling & Recovery

### Scraping Failures

```typescript
// Article fetch failed
try {
  const html = await fetch(url).then(r => r.text())
} catch (error) {
  // Store error for retry
  await supabase.from('scraped_articles').insert({
    url,
    processed: false,
    error_message: `Failed to fetch: ${error.message}`
  })
  // Continue with next article
}

// LLM extraction failed
try {
  const ottInfo = await extractOTTInfoWithLLM(article)
} catch (error) {
  // Fallback to rule-based extraction
  const ottInfo = extractOTTInfoRuleBased(article)
  // Lower accuracy but doesn't fail completely
}
```

### Retry Strategy

- **Immediate retry**: For network errors
- **Next day retry**: Failed articles re-attempted
- **Max retries**: 3 attempts before permanent failure
- **Dead letter queue**: Failed articles logged for manual review

---

## Summary

**Data Flow Summary**:
1. **Movies**: Wikipedia → Parse → Store (movies) → Index (Meilisearch)
2. **OTT Info**: RSS → Scrape → LLM Extract → Match → Store (ott_availability) → Update Index
3. **Search**: User Input → API → Meilisearch → Results → Display
4. **Details**: Movie ID → API → Supabase → Full Data → Render

**Batch Process**: Daily cron fetches 120 articles, extracts OTT data with LLM, matches to 20-40 movies, updates availability

**Key Insight**: The system uses **Wikipedia for authoritative movie data** and **news scraping + LLM for timely OTT information** that wouldn't be available otherwise.
