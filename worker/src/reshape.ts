// worker/src/reshape.ts
// Pure: TMDB payload in, our contract out. No fetch, no env.

export type MediaType = 'movie' | 'tv';

export type CastMember = {
  name: string;
  character: string | null;
  profilePath: string | null;
};

export type TitleDetails = {
  schemaVersion: 1;
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  year: number | null;
  overview: string;
  runtimeMinutes: number | null;
  seasons: number | null;
  genres: string[];
  backdropPath: string | null;
  posterPath: string | null;
  cast: CastMember[];
};

const MAX_CAST = 8;

// "2010-07-16" -> 2010. TMDB sends "" (not null) for unknown dates.
export function yearOf(date: unknown): number | null {
  if (typeof date !== 'string' || date.length < 4) return null;
  const year = Number(date.slice(0, 4));
  return Number.isInteger(year) && year > 0 ? year : null;
}

// TMDB is loose about types, so check each field instead of trusting it.
const str = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null);
const num = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null;

export function reshape(
  mediaType: MediaType,
  tmdbId: number,
  raw: any, // untrusted input, validated field by field below
): TitleDetails {
  const isMovie = mediaType === 'movie';

  const runtime = isMovie
    ? num(raw.runtime)
    : Array.isArray(raw.episode_run_time)
      ? num(raw.episode_run_time[0])
      : null;

  const genres: string[] = Array.isArray(raw.genres)
    ? raw.genres.map((g: any) => str(g?.name)).filter((n: string | null): n is string => n !== null)
    : [];

  const cast: CastMember[] = Array.isArray(raw.credits?.cast)
    ? raw.credits.cast
        .slice(0, MAX_CAST)
        .map((c: any) => ({
          name: str(c?.name),
          character: str(c?.character),
          profilePath: str(c?.profile_path),
        }))
        .filter((c: { name: string | null }): c is CastMember => c.name !== null)
    : [];

  return {
    schemaVersion: 1,
    tmdbId,
    mediaType,
    title: str(isMovie ? raw.title : raw.name) ?? 'Untitled',
    year: yearOf(isMovie ? raw.release_date : raw.first_air_date),
    overview: str(raw.overview) ?? '',
    runtimeMinutes: runtime,
    seasons: isMovie ? null : num(raw.number_of_seasons),
    genres,
    backdropPath: str(raw.backdrop_path),
    posterPath: str(raw.poster_path),
    cast,
  };
}