/**
 * TMDB API integration layer.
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

export interface TmdbEnrichedMetadata {
  tmdbId: number;
  title: string;
  year: number;
  runtimeMinutes: number;
  synopsis: string;
  genres: string[];
  director: string;
  posterUrl?: string;
  backdropUrl?: string;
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

async function tmdbFetchJson<T>(url: string, apiKey: string): Promise<T> {
  const trimmed = apiKey.trim();
  const isBearer = trimmed.length > 40;
  const targetUrl = isBearer
    ? url
    : `${url}${url.includes("?") ? "&" : "?"}api_key=${encodeURIComponent(trimmed)}`;

  const res = await fetch(targetUrl, {
    headers: isBearer
      ? { Authorization: `Bearer ${trimmed}`, Accept: "application/json" }
      : { Accept: "application/json" },
  });
  if (!res.ok) {
    throw new Error(`TMDB request failed (HTTP ${res.status})`);
  }
  return (await res.json()) as T;
}

export async function enrichMovieFromTmdb(
  titleQuery: string,
  yearHint: number,
  config: TmdbIntegrationConfig,
): Promise<TmdbEnrichedMetadata> {
  if (!isTmdbConfigured(config)) {
    throw new Error("TMDB API key is not configured in Settings.");
  }

  let searchUrl = buildTmdbSearchUrl(titleQuery, config);
  if (yearHint > 1900) {
    searchUrl += `&year=${yearHint}`;
  }

  const searchRes = await tmdbFetchJson<{
    results: Array<{
      id: number;
      title: string;
      overview: string;
      release_date?: string;
      poster_path?: string | null;
      backdrop_path?: string | null;
    }>;
  }>(searchUrl, config.apiKey);

  const hit = searchRes.results?.[0];
  if (!hit) {
    throw new Error(`No TMDB match found for "${titleQuery}".`);
  }

  const detailsUrl = `https://api.themoviedb.org/3/movie/${hit.id}?language=${encodeURIComponent(
    config.language || "en-US",
  )}&append_to_response=credits`;

  const details = await tmdbFetchJson<{
    id: number;
    title: string;
    overview: string;
    runtime?: number;
    release_date?: string;
    poster_path?: string | null;
    backdrop_path?: string | null;
    genres?: Array<{ name: string }>;
    credits?: { crew?: Array<{ job: string; name: string }> };
  }>(detailsUrl, config.apiKey);

  const director =
    details.credits?.crew?.find((c) => c.job === "Director")?.name ?? "Unknown Director";
  const parsedYear = Number((details.release_date ?? "").slice(0, 4)) || yearHint || 0;

  return {
    tmdbId: details.id,
    title: details.title || hit.title,
    year: parsedYear,
    runtimeMinutes: details.runtime || 0,
    synopsis: details.overview || hit.overview,
    genres: details.genres?.map((g) => g.name).slice(0, 3) ?? [],
    director,
    posterUrl: buildTmdbImageUrl(details.poster_path, "w500") ?? undefined,
    backdropUrl: buildTmdbImageUrl(details.backdrop_path, "w1280") ?? undefined,
  };
}
