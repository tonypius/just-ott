/**
 * Wikipedia API Types
 * Based on MediaWiki API and REST API
 */

// Wikipedia search result from Action API
export interface WikipediaSearchResult {
  ns: number;
  title: string;
  pageid: number;
  timestamp: string;
}

export interface WikipediaSearchResponse {
  query: {
    search: WikipediaSearchResult[];
    searchinfo: {
      totalhits: number;
    };
  };
}

// Wikipedia page extract (summary)
export interface WikipediaExtractResponse {
  query: {
    pages: {
      pageid: number;
      title: string;
      extract: string;
    }[];
  };
}

// Wikipedia image info
export interface WikipediaImageInfo {
  url: string;
  descriptionurl: string;
}

// Wikipedia structured data (REST API)
// Film infobox structure
export interface WikipediaFilmInfobox {
  name: string;
  image?: string;
  image_size?: string;
  alt?: string;
  caption?: string;
  director?: string | string[];
  producer?: string | string[];
  writer?: string | string[];
  screenplay?: string | string[];
  story?: string | string[];
  based_on?: string;
  starring?: string | string[];
  narrated?: string;
  music?: string | string[];
  cinematography?: string | string[];
  editing?: string | string[];
  production_company?: string | string[];
  distributor?: string | string[];
  released?: string;
  release_date?: string;
  runtime?: number | string;
  country?: string | string[];
  language?: string | string[];
  budget?: string;
  gross?: string;
}

// General page structure (from REST API)
export interface WikipediaStructuredContent {
  title: string;
  text: string;
}

// Movie data transformed from Wikipedia
export interface WikipediaMovieData {
  // IDs and references
  wikipedia_title: string;
  wikipedia_url: string;
  imdb_id?: string;
  tmdb_id?: number;

  // Basic info
  title: string;
  original_title?: string;
  year: number;
  release_date?: Date;

  // Content type
  content_type: 'movie' | 'tv_show' | 'documentary';

  // Metadata
  plot?: string;
  runtime?: number; // in minutes
  genres?: string[];
  poster_url?: string;
  backdrop_url?: string;

  // Regional content
  primary_language: string;
  languages?: string[];

  // Cast & Crew
  cast?: Array<{
    name: string;
    character?: string;
    order?: number;
  }>;
  director?: string;
  director_cast?: string[]; // Multiple directors

  // Box office
  budget?: string;
  gross?: string;
}

// Search result for autocomplete
export interface WikipediaMovieSearchResult {
  id: string; // UUID - will be assigned later
  title: string;
  year?: number;
  director?: string;
  poster_url?: string;
  genres?: string[];
  primary_language?: string;
  platforms?: string[]; // OTT platforms (from separate data)
}
