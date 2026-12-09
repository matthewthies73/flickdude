// worker/test/screens.spec.ts
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildScreen } from '../src/build';
import { LANES, LANE_BY_ID } from '../src/lanes';
import { lanesForScreen, SCREENS, type ScreenId } from '../src/screens';
import curated from '../src/data/curated.json';

const env = { TMDB_TOKEN: 'test' } as Env;
const screenIds = Object.keys(SCREENS) as ScreenId[];

afterEach(() => vi.unstubAllGlobals());

describe('lane registry', () => {
  it('has unique ids that the app accepts as slugs', () => {
    expect(new Set(LANES.map(l => l.id)).size).toBe(LANES.length);
    for (const lane of LANES) expect(lane.slug ?? lane.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it('has curated data for every curated lane', () => {
    const have = new Set(curated.lanes.map(l => l.id));
    for (const lane of LANES) {
      if (lane.source.kind === 'curated') expect(have, lane.id).toContain(lane.id);
    }
  });
});

describe('screens', () => {
  it('only place lanes that exist', () => {
    for (const id of screenIds) {
      for (const p of SCREENS[id] as { lane: string }[]) expect(LANE_BY_ID.has(p.lane), p.lane).toBe(true);
    }
  });

  it('sort lanes by explicit order', () => {
    const ids = lanesForScreen('home').map(l => l.id);
    expect(ids[0]).toBe('free-classics');
    expect(ids.at(-1)).toBe('tv-scifi-fantasy');
  });
});

describe('buildScreen', () => {
  const tmdbResponse = (results: unknown[]) => new Response(JSON.stringify({ results }));

  it('returns curated and live lanes, and drops a lane whose fetch fails', async () => {
    let calls = 0;
    vi.stubGlobal('fetch', async () => {
      calls++;
      // The first live lane fails, the others succeed.
      if (calls === 1) return new Response('nope', { status: 500 });
      return tmdbResponse([
        { id: 1, title: 'Has poster', release_date: '2001-05-05', poster_path: '/a.jpg' },
        { id: 2, title: 'No poster', release_date: '2002-01-01', poster_path: null },
      ]);
    });

    const res = await buildScreen('series', { lanes: 20, items: 50 }, env);
    const ids = res.lanes.map(l => l.id);

    expect(ids).not.toContain('trending-tv'); // failed, dropped
    expect(ids).toContain('great-tv'); // curated, unaffected
    const live = res.lanes.find(l => l.id === 'tv-scifi-fantasy')!;
    expect(live.items).toEqual([
      { tmdbId: 1, mediaType: 'tv', title: 'Has poster', year: 2001, posterPath: '/a.jpg', playback: { type: 'providers' } },
    ]);
  });

  it('honors the lanes and items limits, and fetches nothing it will not return', async () => {
    const fetchSpy = vi.fn(async () => tmdbResponse([]));
    vi.stubGlobal('fetch', fetchSpy);

    const res = await buildScreen('home', { lanes: 2, items: 5 }, env);

    expect(res.lanes.map(l => l.id)).toEqual(['free-classics', 'free-scifi-horror']);
    expect(res.lanes.every(l => l.items.length <= 5)).toBe(true);
    expect(fetchSpy).not.toHaveBeenCalled(); // the first two lanes are curated
  });
});
