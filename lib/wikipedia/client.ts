/**
 * Wikipedia API Client
 * Uses MediaWiki Action API and REST API to fetch movie data
 */

import type {
  WikipediaSearchResponse,
  WikipediaExtractResponse,
  WikipediaFilmInfobox,
  WikipediaMovieData,
  WikipediaMovieSearchResult,
} from './types';

const WIKIPEDIA_API_BASE = 'https://en.wikipedia.org/w/api.php';
const WIKIPEDIA_REST_BASE = 'https://en.wikipedia.org/api/rest_v1';

/**
 * Search Wikipedia for movies, people, etc.
 */
export async function searchWikipedia(
  query: string,
  limit: number = 10
): Promise<WikipediaSearchResponse> {
  const url = new URL(WIKIPEDIA_API_BASE);
  url.searchParams.set('action', 'query');
  url.searchParams.set('list', 'search');
  url.searchParams.set('srsearch', query);
  url.searchParams.set('srlimit', limit.toString());
  url.searchParams.set('srprop', 'snippet|titlesnippet|wordcount|timestamp');
  url.searchParams.set('format', 'json');
  url.searchParams.set('origin', '*');

  const response = await fetch(url.toString());
  if (!response.ok) {
    throw new Error(`Wikipedia search failed: ${response.statusText}`);
  }

  return response.json();
}

/**
 * Get page extract (summary text) for a Wikipedia page
 */
export async function getPageExtract(title: string): Promise<string> {
  const url = new URL(WIKIPEDIA_API_BASE);
  url.searchParams.set('action', 'query');
  url.searchParams.set('prop', 'extracts');
  url.searchParams.set('exintro', '1');
  url.searchParams.set('explaintext', '1');
  url.searchParams.set('titles', title);
  url.searchParams.set('format', 'json');
  url.searchParams.set('origin', '*');

  const response = await fetch(url.toString());
  if (!response.ok) {
    throw new Error(`Wikipedia extract failed: ${response.statusText}`);
  }

  const data: WikipediaExtractResponse = await response.json();
  const pages = Object.values(data.query.pages);

  if (pages.length === 0) {
    return '';
  }

  return (pages[0]?.extract || '').substring(0, 2000); // Limit to 2000 chars
}

/**
 * Get the full page HTML (for parsing infobox)
 */
export async function getPageHtml(title: string): Promise<string> {
  const url = new URL(`${WIKIPEDIA_REST_BASE}/page/html/${encodeURIComponent(title)}`);

  const response = await fetch(url.toString());
  if (!response.ok) {
    throw new Error(`Wikipedia HTML fetch failed: ${response.statusText}`);
  }

  return response.text();
}

/**
 * Get structured content from Wikipedia (if available)
 */
export async function getStructuredContent(title: string): Promise<any> {
  try {
    const url = new URL(`${WIKIPEDIA_REST_BASE}/page/structured/${encodeURIComponent(title)}`);

    const response = await fetch(url.toString());
    if (!response.ok) {
      return null;
    }

    return await response.json();
  } catch {
    return null;
  }
}

/**
 * Get the main image for a Wikipedia page
 */
export async function getPageImage(title: string): Promise<string | null> {
  try {
    // First, get page images
    const url = new URL(WIKIPEDIA_API_BASE);
    url.searchParams.set('action', 'query');
    url.searchParams.set('prop', 'pageimages');
    url.searchParams.set('titles', title);
    url.searchParams.set('pithumbsize', '500'); // Get 500px thumbnail
    url.searchParams.set('format', 'json');
    url.searchParams.set('origin', '*');

    const response = await fetch(url.toString());
    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    const pages = Object.values(data.query.pages);
    const page = pages[0] as any;

    return page?.thumbnail?.source || null;
  } catch {
    return null;
  }
}

/**
 * Extract IMDb ID from Wikipedia page (if present in infobox/external links)
 */
export async function extractImdbId(title: string): Promise<string | null> {
  try {
    const html = await getPageHtml(title);

    // Look for IMDb links in the page
    // Common patterns:
    // - imdb.com/title/ttXXXXXXX/
    // - imdb.com/name/nmXXXXXXX/

    const imdbPattern = /imdb\.com\/title\/(tt\d+)/i;
    const match = html.match(imdbPattern);

    if (match && match[1]) {
      return match[1];
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * Parse a film infobox from Wikipedia HTML
 */
export async function parseFilmInfobox(title: string): Promise<Partial<WikipediaFilmInfobox>> {
  try {
    const html = await getPageHtml(title);

    // Extract infobox data using regex patterns
    const infobox: Partial<WikipediaFilmInfobox> = {};

    // Extract name
    const titleMatch = html.match(/<title>(.+?) - Wikipedia<\/title>/i);
    if (titleMatch) {
      infobox.name = titleMatch[1].replace(/ \(.+?\)$/, ''); // Remove suffixes like "(film)"
    }

    // Extract director(s)
    const directorMatches = html.matchAll(
      /Director(?:s)?[\s\S]{0,200}?<td[^>]*>([\s\S]{0,500})?<\/td>/gi
    );
    const directors: string[] = [];
    for (const match of directorMatches) {
      const cell = match[1] || '';
      // Extract linked page names
      const links = cell.matchAll(/href="\/wiki\/[^"]+"[^>]*>([^<]+)<\//g);
      for (const link of links) {
        const name = link[1].trim();
        if (name && !directors.includes(name)) {
          directors.push(name);
        }
      }
    }
    if (directors.length > 0) {
      infobox.director = directors.length === 1 ? directors[0] : directors;
    }

    // Extract starring/cast
    const starringMatch = html.match(
      /Starring[\s\S]{0,200}?<td[^>]*>([\s\S]{0,500})<\/td>/i
    );
    if (starringMatch) {
      const cell = starringMatch[1];
      const cast: string[] = [];
      const links = cell.matchAll(/href="\/wiki\/[^"]+"[^>]*>([^<]+)<\/a>/g);
      for (const link of links) {
        const name = link[1].trim();
        if (name && !cast.includes(name) && !name.includes('[')) {
          cast.push(name);
        }
      }
      if (cast.length > 0) {
        infobox.starring = cast.slice(0, 10); // Limit to top 10
      }
    }

    // Extract release date
    const releaseMatch = html.match(
      /Release date[\s\S]{0,200}?<td[^>]*>([^<]+(?:<[^>]+>[^<]+<\/[^>]+>)?[^<]*)<\/td>/i
    );
    if (releaseMatch) {
      const dateText = releaseMatch[1].replace(/<[^>]+>/g, '').trim();
      infobox.release_date = dateText;
    }

    // Extract runtime
    const runtimeMatch = html.match(/Runtime[\s\S]{0,200}?<td[^>]*>([^<]+)<\/td>/i);
    if (runtimeMatch) {
      const runtimeText = runtimeMatch[1].trim();
      // Parse minutes from various formats
      const minutesMatch = runtimeText.match(/(\d+)\s*minutes?/i);
      if (minutesMatch) {
        infobox.runtime = parseInt(minutesMatch[1], 10);
      } else {
        const hoursMatch = runtimeText.match(/(\d+)\s*h(?:ours?)?\s*(\d+)\s*m?/i);
        if (hoursMatch) {
          infobox.runtime = parseInt(hoursMatch[1], 10) * 60 + parseInt(hoursMatch[2] || '0', 10);
        }
      }
    }

    // Extract country
    const countryMatch = html.match(
      /Country[\s\S]{0,200}?<td[^>]*>([\s\S]{0,500})<\/td>/i
    );
    if (countryMatch) {
      const cell = countryMatch[1];
      const countries: string[] = [];
      const links = cell.matchAll(/href="\/wiki\/[^"]+"[^>]*>([^<]+)<\/a>/g);
      for (const link of links) {
        const name = link[1].trim();
        if (name && !countries.includes(name)) {
          countries.push(name);
        }
      }
      if (countries.length > 0) {
        infobox.country = countries.length === 1 ? countries[0] : countries;
      }
    }

    // Extract language(s)
    const languageMatch = html.match(
      /Language[\s\S]{0,200}?<td[^>]*>([\s\S]{0,500})<\/td>/i
    );
    if (languageMatch) {
      const cell = languageMatch[1];
      const languages: string[] = [];
      const links = cell.matchAll(/href="\/wiki\/[^"]+"[^>]*>([^<]+)<\/a>/g);
      for (const link of links) {
        const name = link[1].trim();
        if (name && !languages.includes(name)) {
          languages.push(name);
        }
      }
      if (languages.length > 0) {
        infobox.language = languages.length === 1 ? languages[0] : languages;
      }
    }

    // Extract budget
    const budgetMatch = html.match(/Budget[\s\S]{0,200}?<td[^>]*>([^<]+)<\/td>/i);
    if (budgetMatch) {
      infobox.budget = budgetMatch[1].trim();
    }

    // Extract gross/box office
    const grossMatch = html.match(/Box office[\s\S]{0,200}?<td[^>]*>([^<]+)<\/td>/i);
    if (grossMatch) {
      infobox.gross = grossMatch[1].trim();
    }

    return infobox;
  } catch (error) {
    console.error('Error parsing film infobox:', error);
    return {};
  }
}

/**
 * Transform Wikipedia data to our Movie schema
 */
export async function transformWikipediaToMovie(
  title: string
): Promise<WikipediaMovieData | null> {
  try {
    // Get all data in parallel
    const [infobox, extract, imageUrl, imdbId] = await Promise.all([
      parseFilmInfobox(title),
      getPageExtract(title),
      getPageImage(title),
      extractImdbId(title),
    ]);

    // Extract year from infobox or extract
    let year = new Date().getFullYear();
    const yearMatch =
      infobox.release_date?.match(/\b(19|20)\d{2}\b/) ||
      extract.match(/\b(19|20)\d{2}\b/);
    if (yearMatch) {
      year = parseInt(yearMatch[0], 10);
    }

    // Determine primary language
    const language = Array.isArray(infobox.language)
      ? infobox.language[0]
      : infobox.language || 'Hindi'; // Default to Hindi for Indian cinema

    // Map to our language code
    const languageMap: Record<string, string> = {
      Hindi: 'hi',
      Tamil: 'ta',
      Telugu: 'te',
      Malayalam: 'ml',
      Kannada: 'kn',
      English: 'en',
      Punjabi: 'pa',
      Marathi: 'mr',
      Gujarati: 'gu',
      Bengali: 'bn',
    };

    const primaryLanguage = languageMap[language] || 'hi';

    // Determine if it's a movie (default)
    const content_type: 'movie' | 'tv_show' | 'documentary' = 'movie';

    return {
      wikipedia_title: title,
      wikipedia_url: `https://en.wikipedia.org/wiki/${encodeURIComponent(title)}`,
      imdb_id: imdbId || undefined,
      tmdb_id: undefined,

      title: infobox.name || title,
      original_title: undefined,
      year,
      release_date: infobox.release_date
        ? new Date(infobox.release_date)
        : undefined,
      content_type,

      plot: extract,
      runtime: typeof infobox.runtime === 'number' ? infobox.runtime : undefined,
      poster_url: imageUrl || undefined,
      backdrop_url: undefined,

      primary_language: primaryLanguage,
      languages: Array.isArray(infobox.language)
        ? infobox.language.map((l) => languageMap[l] || l)
        : [primaryLanguage],

      cast: infobox.starring
        ? (Array.isArray(infobox.starring)
            ? infobox.starring
            : [infobox.starring]
          ).map((name) => ({ name }))
        : [],

      director: Array.isArray(infobox.director)
        ? infobox.director.join(', ')
        : infobox.director,
      director_cast: Array.isArray(infobox.director) ? infobox.director : undefined,

      budget: infobox.budget,
      gross: infobox.gross,
    };
  } catch (error) {
    console.error(`Error transforming Wikipedia data for ${title}:`, error);
    return null;
  }
}

/**
 * Search movies specifically (filters out non-film results)
 */
export async function searchMovies(
  query: string,
  limit: number = 10
): Promise<WikipediaMovieSearchResult[]> {
  const results = await searchWikipedia(query + ' film', limit);

  return results.query.search.map((result) => {
    // Try to extract year from snippet
    const yearMatch = result.snippet?.match(/\b(19|20)\d{2}\b/);
    const year = yearMatch ? parseInt(yearMatch[0], 10) : undefined;

    // Use page ID as temporary ID (will be replaced with UUID when saved)
    return {
      id: `wp-${result.pageid}`,
      title: result.title.replace(/ \(.+?\)$/, ''), // Remove suffixes
      year,
      poster_url: undefined, // Will be fetched separately
    };
  });
}
