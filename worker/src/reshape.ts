// worker/src/reshape.ts
// Pure: TMDB payload in, our contract out. No fetch, no env.

export type MediaType = 'movie' | 'tv';

export type CastMember = {
  name: string;
  character: string | null;
  profilePath: string | null;
};

// A title's logo image (transparent PNG with the stylized title), if TMDB has one.
export type Logo = {
  path: string;
  /** width / height, so the app can size the image without loading it first */
  aspectRatio: number;
};

// "Others also watched": a similar title, shown as a landscape thumbnail.
export type Recommendation = {
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  year: number | null;
  backdropPath: string;
};

// One place a title can be watched (a streaming service), with its logo.
export type Provider = {
  id: number;
  name: string;
  logoPath: string | null;
};

// Where to watch in one region, grouped the way people choose: with a subscription,
// free (including with ads), to rent, to buy. Data from TMDB, which gets it from JustWatch.
export type Providers = {
  region: 'US';
  /** TMDB's own page for this title's watch options (no deep links into other apps). */
  link: string | null;
  stream: Provider[];
  free: Provider[];
  rent: Provider[];
  buy: Provider[];
};

export type SeasonSummary = { number: number; name: string; episodeCount: number };

export type TitleDetails = {
  schemaVersion: 1;
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  year: number | null;
  overview: string;
  runtimeMinutes: number | null;
  seasons: number | null;
  /** TV: the seasons to pick from (specials, season 0, are left out). */
  seasonList: SeasonSummary[];
  genres: string[];
  backdropPath: string | null;
  posterPath: string | null;
  /** US age rating, e.g. "R" or "TV-MA" */
  certification: string | null;
  logo: Logo | null;
  /** Movies only. TV shows have `creators` instead. */
  directors: string[];
  writers: string[];
  creators: string[];
  cast: CastMember[];
  recommendations: Recommendation[];
  providers: Providers;
};

const MAX_CAST = 15; // the app shows 15: three columns of five
const MAX_CREW = 4; // names per crew group
const MAX_RECOMMENDATIONS = 8; // the app shows 8: four columns of two
const REGION = 'US' as const;
const MAX_PROVIDERS = 12; // per group
const WRITER_JOBS = new Set(['Writer', 'Screenplay', 'Story', 'Teleplay']);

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

// Unique non-empty names, in order, at most MAX_CREW.
function names(people: unknown[]): string[] {
  const out = new Set<string>();
  for (const p of people) {
    const name = str((p as any)?.name);
    if (name) out.add(name);
  }
  return [...out].slice(0, MAX_CREW);
}

function certificationOf(isMovie: boolean, raw: any): string | null {
  if (isMovie) {
    const us = raw.release_dates?.results?.find((r: any) => r?.iso_3166_1 === 'US');
    const dates: any[] = Array.isArray(us?.release_dates) ? us.release_dates : [];
    // Prefer the theatrical release (type 3), otherwise any release that has a rating.
    const pick = dates.find(d => d?.type === 3 && str(d?.certification)) ?? dates.find(d => str(d?.certification));
    return str(pick?.certification);
  }
  const us = raw.content_ratings?.results?.find((r: any) => r?.iso_3166_1 === 'US');
  return str(us?.rating);
}

// Best English logo (or a language-less one) that the app can draw: PNG or JPG, not SVG.
function logoOf(raw: any): Logo | null {
  const logos: any[] = Array.isArray(raw.images?.logos) ? raw.images.logos : [];
  const usable = logos.filter(
    l => /\.(png|jpe?g)$/i.test(str(l?.file_path) ?? '') && num(l?.aspect_ratio) !== null,
  );
  const pool = usable.some(l => l.iso_639_1 === 'en')
    ? usable.filter(l => l.iso_639_1 === 'en')
    : usable.filter(l => l.iso_639_1 == null);
  const best = [...pool].sort((a, b) => (b.vote_average ?? 0) - (a.vote_average ?? 0))[0];
  return best ? { path: best.file_path, aspectRatio: best.aspect_ratio } : null;
}

function providerGroup(...lists: unknown[]): Provider[] {
  const seen = new Set<number>();
  const out: (Provider & { priority: number })[] = [];
  for (const list of lists) {
    if (!Array.isArray(list)) continue;
    for (const p of list) {
      const id = p?.provider_id;
      const name = str(p?.provider_name);
      if (!Number.isInteger(id) || id <= 0 || !name || seen.has(id)) continue;
      seen.add(id);
      out.push({ id, name, logoPath: str(p?.logo_path), priority: num(p?.display_priority) ?? 999 });
    }
  }
  return out
    .sort((a, b) => a.priority - b.priority || a.name.localeCompare(b.name))
    .slice(0, MAX_PROVIDERS)
    .map(({ priority: _priority, ...provider }) => provider);
}

function providersOf(raw: any): Providers {
  const region = raw['watch/providers']?.results?.[REGION];
  return {
    region: REGION,
    link: str(region?.link),
    stream: providerGroup(region?.flatrate),
    free: providerGroup(region?.free, region?.ads),
    rent: providerGroup(region?.rent),
    buy: providerGroup(region?.buy),
  };
}

function recommendationsOf(mediaType: MediaType, raw: any): Recommendation[] {
  const results: any[] = Array.isArray(raw.recommendations?.results) ? raw.recommendations.results : [];
  const out: Recommendation[] = [];
  for (const r of results) {
    const id = r?.id;
    const title = str(r?.title) ?? str(r?.name);
    const backdropPath = str(r?.backdrop_path); // a thumbnail without a picture isn't worth showing
    if (!Number.isInteger(id) || id <= 0 || !title || !backdropPath) continue;
    out.push({
      tmdbId: id,
      mediaType,
      title,
      year: yearOf(r.release_date ?? r.first_air_date),
      backdropPath,
    });
    if (out.length === MAX_RECOMMENDATIONS) break;
  }
  return out;
}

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

  const crew: unknown[] = Array.isArray(raw.credits?.crew) ? raw.credits.crew : [];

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
    seasonList: isMovie ? [] : seasonListOf(raw),
    genres,
    backdropPath: str(raw.backdrop_path),
    posterPath: str(raw.poster_path),
    certification: certificationOf(isMovie, raw),
    logo: logoOf(raw),
    directors: isMovie ? names(crew.filter((c: any) => c?.job === 'Director')) : [],
    writers: names(crew.filter((c: any) => WRITER_JOBS.has(c?.job))),
    creators: isMovie ? [] : names(Array.isArray(raw.created_by) ? raw.created_by : []),
    cast,
    recommendations: recommendationsOf(mediaType, raw),
    providers: providersOf(raw),
  };
}

// TV: the real seasons (number 1 and up, with episodes), in order.
export function seasonListOf(raw: any): SeasonSummary[] {
  const list: unknown[] = Array.isArray(raw?.seasons) ? raw.seasons : [];
  const out: SeasonSummary[] = [];
  for (const s of list as any[]) {
    const number = num(s?.season_number);
    const episodeCount = num(s?.episode_count);
    if (number === null || number < 1 || episodeCount === null || episodeCount < 1) continue;
    out.push({ number, name: str(s?.name) ?? `Season ${number}`, episodeCount });
  }
  return out.sort((a, b) => a.number - b.number);
}
