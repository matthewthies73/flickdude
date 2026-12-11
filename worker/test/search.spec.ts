import { expect, it } from 'vitest';
import curated from '../src/data/curated.json';
import { cleanQuery, playbackFor, shapeSearch } from '../src/search';

const movie = (id: number, extra: object = {}) => ({ id, media_type: 'movie', title: `M${id}`, release_date: '2001-05-05', poster_path: `/p${id}.jpg`, ...extra });

it('shapes titles, adds a person\'s known titles, dedupes, skips poster-less', () => {
  const out = shapeSearch({
    results: [
      movie(1),
      movie(2, { poster_path: null }),
      { id: 9, media_type: 'person', known_for: [movie(1), { ...movie(3), media_type: 'movie' }, { id: 4, media_type: 'tv', name: 'S4', first_air_date: '1999-01-01', poster_path: '/s.jpg' }] },
      { id: 5, media_type: 'collection', name: 'x' },
    ],
  });
  expect(out.map(i => `${i.mediaType}-${i.tmdbId}`)).toEqual(['movie-1', 'movie-3', 'tv-4']);
  expect(out[0]).toMatchObject({ title: 'M1', year: 2001, posterPath: '/p1.jpg', playback: { type: 'providers' } });
  expect(shapeSearch(null)).toEqual([]);
});

it('marks curated free titles as playable', () => {
  const free = (curated as any).lanes.flatMap((l: any) => l.items).find((i: any) => i.playback.type === 'archive');
  expect(playbackFor(free.mediaType, free.tmdbId)).toEqual(free.playback);
  expect(playbackFor('movie', 1)).toEqual({ type: 'providers' });
});

it('cleans queries', () => {
  expect(cleanQuery('  tom   hanks ')).toBe('tom hanks');
  expect(cleanQuery('')).toBeNull();
  expect(cleanQuery(null)).toBeNull();
  expect(cleanQuery('x'.repeat(81))).toBeNull();
});

import { vi } from 'vitest';
import worker from '../src/index';

it('GET /v1/search validates q and returns cards', async () => {
  const env = { TMDB_TOKEN: 't' } as Env;
  const get = (path: string) => worker.fetch(new Request(`http://x${path}`), env);
  vi.stubGlobal('fetch', async (url: string) => {
    expect(url).toContain('query=tom%20hanks');
    return new Response(JSON.stringify({ results: [movie(7)] }));
  });
  expect((await get('/v1/search')).status).toBe(400);
  expect((await get('/v1/search?q=%20')).status).toBe(400);
  const res = await get('/v1/search?q=tom%20hanks');
  expect(res.status).toBe(200);
  expect(res.headers.get('Cache-Control')).toBe('public, max-age=3600');
  const body: any = await res.json();
  expect(body.query).toBe('tom hanks');
  expect(body.results.map((i: any) => i.tmdbId)).toEqual([7]);
  vi.unstubAllGlobals();
  vi.stubGlobal('fetch', async () => new Response('x', { status: 500 }));
  expect((await get('/v1/search?q=a')).status).toBe(502);
  vi.unstubAllGlobals();
});
