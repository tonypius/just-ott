# JustOTT Documentation

Welcome to the JustOTT documentation. This folder contains detailed technical documentation about the system architecture, data flow, and development guides.

## Documentation Index

### 📚 [README.md](../README.md)
**Getting Started Guide**
- Installation instructions
- Environment setup
- Running the application
- Deployment guide
- Troubleshooting

### 🏗️ [ARCHITECTURE.md](./ARCHITECTURE.md)
**System Architecture & Data Pipeline**
- High-level architecture overview
- Data sources and their purposes
- Complete data pipeline flow (3 phases)
- Backend services architecture
- Data models and entities
- Cron job schedule
- Performance optimizations
- Security considerations

### 🔄 [DATA_FLOW.md](./DATA_FLOW.md)
**Data Flow & Sequence Diagrams**
- Complete data lifecycle diagram
- Sequence 1: Movie discovery & indexing
- Sequence 2: Daily OTT scraping pipeline
- Sequence 3: User search flow
- Sequence 4: Movie details view
- Data transformation pipeline
- Batch process states
- Performance metrics
- Error handling & recovery

### 💻 [DEVELOPER_GUIDE.md](./DEVELOPER_GUIDE.md)
**Developer Quick Reference**
- Quick start commands
- Project structure overview
- Key files explained
- API endpoints reference
- Database tables reference
- Common tasks
- Debugging tips
- Deployment checklist

## Quick Navigation

### For New Developers
1. Start with [README.md](../README.md) to set up your environment
2. Read [ARCHITECTURE.md](./ARCHITECTURE.md) to understand the system
3. Use [DEVELOPER_GUIDE.md](./DEVELOPER_GUIDE.md) as a reference

### For Understanding Data Flow
1. Read the [DATA_FLOW.md](./DATA_FLOW.md) for sequence diagrams
2. Check [ARCHITECTURE.md](./ARCHITECTURE.md) for component details
3. Refer to [DEVELOPER_GUIDE.md](./DEVELOPER_GUIDE.md) for implementation

### For Troubleshooting
1. Check [README.md](../README.md) troubleshooting section
2. Review [DEVELOPER_GUIDE.md](./DEVELOPER_GUIDE.md) debugging tips
3. Check [ARCHITECTURE.md](./ARCHITECTURE.md) for monitoring & observability

## System Overview

JustOTT is a **serverless web application** that aggregates OTT streaming availability for Indian movies.

### Key Components

| Component | Technology | Purpose |
|-----------|-----------|---------|
| **Frontend** | Next.js 14 + React | User interface |
| **Database** | Supabase (PostgreSQL) | Movie data storage |
| **Search** | Meilisearch | Fast autocomplete search |
| **Scraper** | Cheerio + LLM | Extract OTT info from news |
| **Movie Data** | Wikipedia API | Movie metadata |
| **Hosting** | Vercel | Serverless deployment |

### Data Pipeline Summary

```
Wikipedia API → Movies → Meilisearch ← OTT Availability ← Scraper ← News Articles + LLM
```

1. **Movie Discovery**: Wikipedia API search → Parse infobox → Store in database
2. **OTT Collection**: RSS feeds → Scrape articles → LLM extraction → Match to movies
3. **Search**: Meilisearch provides fast autocomplete with typo tolerance
4. **Updates**: Daily cron job runs scraper pipeline

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                      USER INTERFACE                         │
│  (Next.js 14 + shadcn/ui + Tailwind CSS)                   │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                      API LAYER                              │
│  (Next.js Serverless Functions)                             │
└─────────────────────────────────────────────────────────────┘
           │                │                │
           ▼                ▼                ▼
┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐
│   Meilisearch   │ │    Supabase     │ │  External APIs  │
│  (Search Index) │ │  (PostgreSQL)   │ │  (Wiki/RSS/LLM) │
└─────────────────┘ └─────────────────┘ └─────────────────┘
```

## Key Statistics

- **API Endpoints**: 3 (search, movie details, cron)
- **Database Tables**: 4 (movies, ott_availability, scraped_articles, search_queries)
- **News Sources**: 6 RSS feeds
- **Daily Articles**: ~120 processed
- **OTT Platforms**: 13 supported
- **Languages**: 10 supported

## Support

- **Issues**: [GitHub Issues](https://github.com/yourusername/justott/issues)
- **Documentation**: This folder
- **Examples**: See code comments and type definitions

## Contributing

When contributing to JustOTT:
1. Read the [ARCHITECTURE.md](./ARCHITECTURE.md) first
2. Follow the patterns in [DEVELOPER_GUIDE.md](./DEVELOPER_GUIDE.md)
3. Update documentation for any changes
4. Test thoroughly before submitting

---

**Last Updated**: 2024-01-07

**Version**: 1.0.0
