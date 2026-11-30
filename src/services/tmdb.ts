/**
 * TMDB API integration readiness layer.
 *
 * Licensing & attribution requirements:
 * - Requires a valid TMDB v3 API key or v4 Read Access Token supplied by the user.
 * - Any application displaying TMDB data or artwork must display the required
 *   attribution notice: "This product uses the TMDB API but is not endorsed or certified by TMDB."
 */

export const TMDB_ATTRIBUTION_TEXT =
  "This product uses the TMDB API but is not endorsed or certified by TMDB.";

export const TMDB_IMAGE_BASE_URL = "https://image.tmdb.org/t/p";

export interface TmdbIntegrationConfig {
  apiKey: string;
  language: string;
  includeAdult: boolean;
}

export function isTmdbConfigured(config: Pick<TmdbIntegrationConfig, "apiKey">): boolean {
  return config.apiKey.trim().length >= 16;
}

export function buildTmdbImageUrl(
  path: string | null | undefined,
  size: "w342" | "w500" | "w780" | "w1280" | "original" = "w500",
): string | null {
  if (!path) return null;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${TMDB_IMAGE_BASE_URL}/${size}${normalized}`;
}

export function buildTmdbSearchUrl(query: string, config: TmdbIntegrationConfig): string {
  const params = new URLSearchParams({
    query,
    language: config.language || "en-US",
    include_adult: String(config.includeAdult),
  });
  return `https://api.themoviedb.org/3/search/movie?${params.toString()}`;
}
