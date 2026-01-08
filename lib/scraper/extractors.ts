/**
 * LLM-based OTT Information Extraction
 * Uses z.ai API (OpenAI-compatible) to extract OTT release info from articles
 */

import * as cheerio from 'cheerio';
import type { ExtractedOTTInfo, ParsedArticle } from './types';
import type { OttPlatformKey } from '@/types';
import { PLATFORM_PATTERNS } from './sources';

/**
 * Extract article content using Cheerio
 */
export async function extractArticleContent(
  html: string,
  url: string
): Promise<ParsedArticle | null> {
  try {
    const $ = cheerio.load(html);

    // Extract title
    const title =
      $('h1').first().text().trim() ||
      $('title').text().replace(' - Wikipedia', '').trim();

    if (!title) {
      return null;
    }

    // Extract content from common article selectors
    const contentSelectors = [
      'article .article-content',
      'article .entry-content',
      'article .post-content',
      'article .content',
      '.article-body',
      '.story-body',
      '.post-body',
      'article p',
      '.description',
      'article',
    ];

    let content = '';
    for (const selector of contentSelectors) {
      const element = $(selector);
      if (element.length > 0) {
        // Get text from all paragraphs within the selector
        const paragraphs: string[] = [];
        element.find('p').each((_, el) => {
          const text = $(el).text().trim();
          if (text.length > 20) { // Filter out short snippets
            paragraphs.push(text);
          }
        });

        content = paragraphs.join('\n\n');

        if (content.length > 200) {
          break;
        }
      }
    }

    if (content.length < 100) {
      // Fallback: get all text from article body
      content = $('article, main, .main-content').text().trim();
    }

    return {
      url,
      source: new URL(url).hostname,
      title,
      content: content.substring(0, 10000), // Limit to 10k chars
    };
  } catch (error) {
    console.error('Error extracting article content:', error);
    return null;
  }
}

/**
 * Create the LLM prompt for OTT extraction
 */
function createExtractionPrompt(article: ParsedArticle): string {
  const platforms = Object.keys(PLATFORM_PATTERNS).join(', ');

  return `You are a movie and OTT streaming information extractor. Analyze this news article and extract information about OTT platform releases.

Article Title: ${article.title}

Article Content:
${article.content}

Available OTT Platforms to match: ${platforms}

Extract the following information in JSON format:
1. List all movies mentioned with their OTT platform release information
2. Identify if the article is primarily about OTT releases
3. Assign a confidence score (0-1) based on how clear the information is

Return ONLY valid JSON in this exact format:
{
  "movies": [
    {
      "title": "Movie Name Here",
      "platform": "netflix|prime_video|hotstar|sonyliv|zee5|mx_player|jiocinema|aha_video|sun_nxt|voot|eros_now|manorama_max|disney_plus",
      "releaseDate": "YYYY-MM-DD (if mentioned, otherwise null)",
      "announcementDate": "YYYY-MM-DD (if mentioned, otherwise null)"
    }
  ],
  "isAboutOTT": true/false,
  "confidence": 0.0-1.0
}

Rules:
- Only extract movies that have confirmed or announced OTT platform releases
- Platform must be one of: ${Object.values(PLATFORM_PATTERNS).join(', ')}
- If a movie is mentioned but no platform is specified, skip it
- If the article is not about OTT releases, set isAboutOTT to false and return empty movies array
- Be conservative with confidence - if information is unclear, set confidence below 0.5`;
}

/**
 * Call z.ai API to extract OTT information
 */
async function callZaiAPI(prompt: string): Promise<any> {
  const apiKey = process.env.ZAI_API_KEY || process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error('ZAI_API_KEY or OPENAI_API_KEY environment variable is not set');
  }

  const apiUrl = process.env.ZAI_API_URL || process.env.OPENAI_API_BASE || 'https://api.openai.com/v1';

  const response = await fetch(`${apiUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: process.env.ZAI_MODEL || 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'You are a precise data extractor. Always return valid JSON and nothing else.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.1, // Low temperature for consistent extraction
      max_tokens: 2000,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Z.ai API error: ${response.status} - ${error}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;

  if (!content) {
    throw new Error('No content in Z.ai API response');
  }

  try {
    // Clean the content - sometimes LLMs add markdown code blocks
    let cleanContent = content.trim();
    if (cleanContent.startsWith('```json')) {
      cleanContent = cleanContent.replace(/```json\n?/, '').replace(/```\n?$/, '');
    } else if (cleanContent.startsWith('```')) {
      cleanContent = cleanContent.replace(/```\n?/, '').replace(/```\n?$/, '');
    }

    return JSON.parse(cleanContent);
  } catch (error) {
    console.error('Failed to parse LLM response:', content.substring(0, 200));
    throw new Error(`Failed to parse Z.ai API response as JSON`);
  }
}

/**
 * Extract OTT information using LLM
 */
export async function extractOTTInfoWithLLM(
  article: ParsedArticle
): Promise<ExtractedOTTInfo | null> {
  try {
    const prompt = createExtractionPrompt(article);
    const result = await callZaiAPI(prompt);

    // Validate and normalize the result
    if (!result || typeof result !== 'object') {
      return null;
    }

    // Normalize platforms to our enum
    const movies = (result.movies || []).map((movie: any) => {
      // Normalize platform name
      let platform = movie.platform?.toLowerCase().replace(/\s+/g, '_') || '';
      if (platform === 'amazon_prime' || platform === 'primevideo') {
        platform = 'prime_video';
      } else if (platform === 'disney_plus' || platform === 'disneyplus') {
        platform = 'disney_plus';
      } else if (platform === 'sony_liv' || platform === 'sonyliv') {
        platform = 'sonyliv';
      } else if (platform === 'mx_player' || platform === 'mxplayer') {
        platform = 'mx_player';
      } else if (platform === 'jio_cinema' || platform === 'jiocinema') {
        platform = 'jiocinema';
      } else if (platform === 'aha_video' || platform === 'ahavideo') {
        platform = 'aha_video';
      } else if (platform === 'sun_nxt' || platform === 'sunnxt') {
        platform = 'sun_nxt';
      } else if (platform === 'eros_now' || platform === 'erosnow') {
        platform = 'eros_now';
      } else if (platform === 'manorama_max' || platform === 'manoramamax') {
        platform = 'manorama_max';
      }

      return {
        title: movie.title || '',
        platform: platform as OttPlatformKey,
        releaseDate: movie.releaseDate || undefined,
        announcementDate: movie.announcementDate || undefined,
      };
    });

    return {
      movies: movies.filter((m) => m.title && m.platform),
      isAboutOTT: result.isAboutOTT === true,
      confidence: typeof result.confidence === 'number' ? result.confidence : 0.5,
    };
  } catch (error) {
    console.error('Error extracting OTT info with LLM:', error);
    return null;
  }
}

/**
 * Rule-based extraction as fallback
 * Uses pattern matching when LLM is not available
 */
export function extractOTTInfoRuleBased(article: ParsedArticle): ExtractedOTTInfo {
  const text = `${article.title} ${article.content}`.toLowerCase();
  const movies: Array<{
    title: string;
    platform: OttPlatformKey;
    releaseDate?: string;
  }> = [];

  // Check if article is about OTT
  const ottKeywords = ['ott release', 'ott platform', 'streaming on', 'now streaming'];
  const isAboutOTT = ottKeywords.some((keyword) => text.includes(keyword));

  if (!isAboutOTT) {
    return { movies: [], isAboutOTT: false, confidence: 0 };
  }

  // Extract platform mentions
  const mentionedPlatforms: { platform: OttPlatformKey; keywords: string[] }[] = [];

  for (const [pattern, platform] of Object.entries(PLATFORM_PATTERNS)) {
    const regex = new RegExp(pattern, 'gi');
    const matches = text.match(regex);
    if (matches) {
      mentionedPlatforms.push({ platform, keywords: matches });
    }
  }

  // Simple rule: if a platform is mentioned, create a placeholder entry
  // Real implementation would need NLP to extract movie names
  for (const { platform } of mentionedPlatforms) {
    // Try to find movie titles in quotes or before platform mentions
    const titleMatch = text.match(/(?:starring|featuring|called|titled|["'])\s*([A-Z][A-Za-z\s]+)/i);
    if (titleMatch) {
      movies.push({
        title: titleMatch[1].trim(),
        platform,
      });
    }
  }

  return {
    movies,
    isAboutOTT: movies.length > 0,
    confidence: movies.length > 0 ? 0.6 : 0,
  };
}
