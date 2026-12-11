// worker/src/index.ts
import { ARCHIVE_ID, pickStream } from './archive';
import { buildScreen } from './build';
import { reshape, type MediaType } from './reshape';
import { isScreenId } from './screens';
import { AskError, MAX_ASK_LENGTH, runAsk } from './ask';
import { cleanQuery, shapeSearch } from './search';
import { shapeSeason, type EpisodeMap } from './seasons';
import episodeMap from './data/episodes.json';

const TMDB_BASE = 'https://api.themoviedb.org/3';
const ONE_DAY = 86400;

// Limits for /v1/screens/<name>. Values are clamped into range (not rejected), so
// a client can't create endless cache variants by asking for odd numbers.
const MAX_LANES = 20;
const MAX_ITEMS = 50;
const SCREEN_CACHE_SECONDS = 600;

function json(body: unknown, status = 200, cacheSeconds = 0): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      // Cache successes for a day. Errors are never cached.
      'Cache-Control': cacheSeconds > 0 ? `public, max-age=${cacheSeconds}` : 'no-store',
    },
  });
}

const error = (status: number, message: string) => json({ error: message }, status);

// GET /v1/title/(movie|tv)/<digits>
const TITLE_ROUTE = /^\/v1\/title\/(movie|tv)\/(\d+)$/;

async function handleTitle(mediaType: MediaType, id: number, env: Env): Promise<Response> {
  // One request carries everything the Details page needs. Age ratings live in
  // different places for movies and TV; logos are filtered to English or language-less.
  const extras = mediaType === 'movie' ? 'release_dates' : 'content_ratings';
  const url =
    `${TMDB_BASE}/${mediaType}/${id}` +
    `?append_to_response=credits,images,recommendations,watch/providers,${extras}` +
    `&include_image_language=en,null&language=en-US`;

  let upstream: Response;
  try {
    upstream = await fetch(url, {
      headers: {
        Authorization: `Bearer ${env.TMDB_TOKEN}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(8000),
      // Edge-cache TMDB's answer so repeat requests never reach TMDB.
      cf: { cacheTtl: ONE_DAY, cacheEverything: true },
    });
  } catch {
    return error(502, 'Upstream request failed');
  }

  if (upstream.status === 404) return error(404, 'Title not found');
  if (!upstream.ok) return error(502, 'Upstream error'); // don't forward TMDB's body

  let raw: unknown;
  try {
    raw = await upstream.json();
  } catch {
    return error(502, 'Upstream returned invalid JSON');
  }

  return json(reshape(mediaType, id, raw), 200, ONE_DAY);
}

// GET /v1/title/tv/<id>/season/<n>
const SEASON_ROUTE = /^\/v1\/title\/tv\/(\d+)\/season\/(\d+)$/;

async function handleSeason(id: number, season: number, env: Env): Promise<Response> {
  let upstream: Response;
  try {
    upstream = await fetch(`${TMDB_BASE}/tv/${id}/season/${season}?language=en-US`, {
      headers: { Authorization: `Bearer ${env.TMDB_TOKEN}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
      cf: { cacheTtl: ONE_DAY, cacheEverything: true },
    });
  } catch {
    return error(502, 'Upstream request failed');
  }
  if (upstream.status === 404) return error(404, 'Season not found');
  if (!upstream.ok) return error(502, 'Upstream error');

  let raw: unknown;
  try {
    raw = await upstream.json();
  } catch {
    return error(502, 'Upstream returned invalid JSON');
  }
  return json(shapeSeason(id, season, raw, episodeMap as EpisodeMap), 200, ONE_DAY);
}

// GET /v1/screens/<name> and the alias GET /v1/home
const SCREEN_ROUTE = /^\/v1\/screens\/([a-z-]+)$/;

// "?lanes=8" -> 8. Missing -> the fallback. Not a whole number -> null (400).
function intParam(params: URLSearchParams, name: string, fallback: number, max: number): number | null {
  const raw = params.get(name);
  if (raw === null) return fallback;
  if (!/^\d+$/.test(raw)) return null;
  return Math.min(Math.max(Number(raw), 1), max);
}

async function handleScreen(name: string, params: URLSearchParams, env: Env): Promise<Response> {
  if (!isScreenId(name)) return error(404, 'Unknown screen');

  const lanes = intParam(params, 'lanes', MAX_LANES, MAX_LANES);
  const items = intParam(params, 'items', MAX_ITEMS, MAX_ITEMS);
  if (lanes === null || items === null) return error(400, 'lanes and items must be whole numbers');

  try {
    const screen = await buildScreen(name, { lanes, items }, env);
    // Nothing built means every lane failed: let the app use its fallback.
    if (screen.lanes.length === 0) return error(502, 'No lanes available');
    return json(screen, 200, SCREEN_CACHE_SECONDS);
  } catch {
    return error(502, 'Could not build screen');
  }
}

// GET /v1/archive/<identifier>/stream
const ARCHIVE_ROUTE = /^\/v1\/archive\/([^/]+)\/stream$/;

async function handleArchiveStream(id: string): Promise<Response> {
  if (!ARCHIVE_ID.test(id)) return error(400, 'Invalid archive id');

  let upstream: Response;
  try {
    upstream = await fetch(`https://archive.org/metadata/${encodeURIComponent(id)}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
      cf: { cacheTtl: ONE_DAY, cacheEverything: true },
    });
  } catch {
    return error(502, 'Upstream request failed');
  }
  if (!upstream.ok) return error(502, 'Upstream error');

  let raw: unknown;
  try {
    raw = await upstream.json();
  } catch {
    return error(502, 'Upstream returned invalid JSON');
  }

  const stream = pickStream(id, raw);
  // Archive answers 200 with an empty object for an unknown id.
  if (!stream) return error(404, 'No playable video');
  // Cached for an hour: servers move, so don't keep a stale fallback URL for long.
  return json(stream, 200, 3600);
}

// GET /v1/search?q=<text>
async function handleSearch(params: URLSearchParams, env: Env): Promise<Response> {
  const q = cleanQuery(params.get('q'));
  if (q === null) return error(400, 'q is required (1 to 80 characters)');

  let upstream: Response;
  try {
    upstream = await fetch(
      `${TMDB_BASE}/search/multi?query=${encodeURIComponent(q)}&include_adult=false&language=en-US&page=1`,
      {
        headers: { Authorization: `Bearer ${env.TMDB_TOKEN}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
        cf: { cacheTtl: 3600, cacheEverything: true },
      },
    );
  } catch {
    return error(502, 'Upstream request failed');
  }
  if (!upstream.ok) return error(502, 'Upstream error');

  let raw: unknown;
  try {
    raw = await upstream.json();
  } catch {
    return error(502, 'Upstream returned invalid JSON');
  }
  return json({ query: q, results: shapeSearch(raw) }, 200, 3600);
}

// GET /v1/ask?q=<question>: the Claude agent (see ask.ts). Needs the ANTHROPIC_API_KEY secret.
async function handleAsk(request: Request, params: URLSearchParams, env: Env): Promise<Response> {
  const q = cleanQuery(params.get('q'), MAX_ASK_LENGTH);
  if (q === null) return error(400, `q is required (1 to ${MAX_ASK_LENGTH} characters)`);
  if (!env.ANTHROPIC_API_KEY) return error(503, 'Ask is not configured');

  // Each question costs real money: limit by client IP when a limiter is bound.
  if (env.ASK_LIMITER) {
    const key = request.headers.get('CF-Connecting-IP') ?? 'unknown';
    const { success } = await env.ASK_LIMITER.limit({ key });
    if (!success) return error(429, 'Too many questions, try again in a minute');
  }

  try {
    const result = await runAsk(q, {
      fetch: (input, init) => fetch(input, init), // not the bare function: Workers throws "Illegal invocation" when it is called as deps.fetch(...)
      tmdbToken: env.TMDB_TOKEN,
      anthropicKey: env.ANTHROPIC_API_KEY,
      model: env.ASK_MODEL,
    });
    return json(result, 200, 3600);
  } catch (e) {
    if (e instanceof AskError) return error(e.status, e.message);
    // Unexpected failure (timeout, bad response, a bug): log it and say what it was.
    console.error('ask failed', e);
    const why = e instanceof Error ? `${e.name}: ${e.message}`.slice(0, 160) : 'unknown';
    return error(502, `Could not answer that (${why})`);
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname, searchParams } = new URL(request.url);

    if (request.method !== 'GET') return error(405, 'Method not allowed');

    const seasonMatch = SEASON_ROUTE.exec(pathname);
    if (seasonMatch) {
      const id = Number(seasonMatch[1]);
      const season = Number(seasonMatch[2]);
      if (!Number.isSafeInteger(id) || id <= 0 || season <= 0 || season > 100) return error(400, 'Invalid id or season');
      return handleSeason(id, season, env);
    }

    const title = TITLE_ROUTE.exec(pathname);
    if (title) {
      const id = Number(title[2]);
      // \d+ allows "0" and huge numbers, so check the range too.
      if (!Number.isSafeInteger(id) || id <= 0) return error(400, 'Invalid id');
      return handleTitle(title[1] as MediaType, id, env);
    }

    const screenName = pathname === '/v1/home' ? 'home' : SCREEN_ROUTE.exec(pathname)?.[1];
    if (screenName !== undefined) return handleScreen(screenName, searchParams, env);

    if (pathname === '/v1/ask') return handleAsk(request, searchParams, env);
    if (pathname === '/v1/search') return handleSearch(searchParams, env);

    const archive = ARCHIVE_ROUTE.exec(pathname);
    if (archive) return handleArchiveStream(archive[1]!);

    // Future routes slot in here: /v1/admin/...
    return error(404, 'Not found');
  },
} satisfies ExportedHandler<Env>;