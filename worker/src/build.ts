// worker/src/build.ts
// Builds one screen: picks its lanes, fetches the live ones from TMDB, takes the
// curated ones from data/curated.json, and assembles the response.

import curatedJson from './data/curated.json';
import type { LaneDefinition, TmdbSource } from './lanes';
import { yearOf } from './reshape';
import { lanesForScreen, TAGLINES, type ScreenId } from './screens';
import type { Lane, LaneItem, ScreenResponse } from './types';

const TMDB_BASE = 'https://api.themoviedb.org/3';
const ONE_HOUR = 3600;

const curatedById = new Map<string, Lane>(
  (curatedJson as unknown as { lanes: Lane[] }).lanes.map(lane => [lane.id, lane]),
);

export type BuildOptions = {
  /** Most lanes to return. The first N by order. */
  lanes: number;
  /** Most items per lane (a lane never returns more than its own limit). */
  items: number;
};

// ---------------------------------------------------------------------------
// Lane sources
// ---------------------------------------------------------------------------

const str = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null);

// TMDB result -> LaneItem, or null when it can't be shown (no poster, bad id).
function toItem(raw: any, source: TmdbSource): LaneItem | null {
  const tmdbId = raw?.id;
  const title = str(raw?.title) ?? str(raw?.name);
  const posterPath = str(raw?.poster_path); // a poster-less card looks broken in a row
  if (!Number.isInteger(tmdbId) || tmdbId <= 0 || !title || !posterPath) return null;
  return {
    tmdbId,
    mediaType: source.mediaType,
    title,
    year: yearOf(raw.release_date ?? raw.first_air_date),
    posterPath,
    playback: { type: 'providers' },
  };
}

async function buildTmdbLane(def: LaneDefinition, source: TmdbSource, count: number, env: Env): Promise<Lane> {
  const query = new URLSearchParams({
    language: 'en-US',
    include_adult: 'false',
    ...source.params, // the lane's own params win over these defaults
  });

  const res = await fetch(`${TMDB_BASE}${source.endpoint}?${query}`, {
    headers: { Authorization: `Bearer ${env.TMDB_TOKEN}`, Accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
    // Edge-cache TMDB's answer so most requests never reach TMDB.
    cf: { cacheTtl: ONE_HOUR, cacheEverything: true },
  });
  if (!res.ok) throw new Error(`TMDB ${res.status}`);

  const data: any = await res.json();
  const results: unknown[] = Array.isArray(data?.results) ? data.results : [];
  const items = results
    .map(raw => toItem(raw, source))
    .filter((item): item is LaneItem => item !== null)
    .slice(0, count);

  return { id: def.id, slug: def.slug ?? def.id, title: def.title, type: def.type, items };
}

function buildCuratedLane(def: LaneDefinition, count: number): Lane {
  const curated = curatedById.get(def.id);
  if (!curated) throw new Error(`no curated data for "${def.id}" (run scripts/sync-curated.mjs)`);
  // The definition owns the title and type, so renaming a lane needs no re-run.
  return {
    id: def.id,
    slug: def.slug ?? def.id,
    title: def.title,
    type: def.type,
    items: curated.items.slice(0, count),
  };
}

async function buildLane(def: LaneDefinition, options: BuildOptions, env: Env): Promise<Lane> {
  const count = Math.min(options.items, def.limit);
  const { source } = def;
  switch (source.kind) {
    case 'tmdb':
      return buildTmdbLane(def, source, count, env);
    case 'curated':
      return buildCuratedLane(def, count);
    default: {
      // A new LaneSource variant that isn't handled above fails to compile here.
      const unhandled: never = source;
      throw new Error(`unhandled lane source ${JSON.stringify(unhandled)}`);
    }
  }
}

// ---------------------------------------------------------------------------
// Screen
// ---------------------------------------------------------------------------

export async function buildScreen(screen: ScreenId, options: BuildOptions, env: Env): Promise<ScreenResponse> {
  // Slice before fetching, so lanes that won't be returned cost no TMDB request.
  const defs = lanesForScreen(screen).slice(0, options.lanes);

  // One failing lane must not blank the screen: keep the ones that worked.
  const settled = await Promise.allSettled(defs.map(def => buildLane(def, options, env)));

  const lanes: Lane[] = [];
  settled.forEach((result, i) => {
    if (result.status === 'rejected') {
      console.warn(`lane "${defs[i]!.id}" failed:`, result.reason);
    } else if (result.value.items.length === 0) {
      console.warn(`lane "${defs[i]!.id}" has no items, skipped`);
    } else {
      lanes.push(result.value);
    }
  });

  const now = new Date();
  const tagline = TAGLINES[screen];
  return {
    schemaVersion: 1,
    // Changes hourly, which is how long TMDB answers are cached.
    version: `${screen}-${now.toISOString().slice(0, 13)}`,
    publishedAt: now.toISOString(),
    lanes,
    ...(tagline ? { tagline } : {}),
  };
}
