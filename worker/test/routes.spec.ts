import { afterEach, expect, it, vi } from 'vitest';
import worker from '../src/index';
const env = { TMDB_TOKEN: 't' } as Env;
const get = (path: string, method = 'GET') => worker.fetch(new Request(`http://x${path}`, { method }), env);
afterEach(() => vi.unstubAllGlobals());

it('routes', async () => {
  vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ results: [{ id: 1, title: 'A', release_date: '2000-01-01', poster_path: '/a.jpg' }] })));
  expect((await get('/v1/screens/nope')).status).toBe(404);
  expect((await get('/v1/screens/home?lanes=abc')).status).toBe(400);
  expect((await get('/v1/home', 'POST')).status).toBe(405);

  const home = await get('/v1/home?lanes=3&items=2');
  expect(home.status).toBe(200);
  expect(home.headers.get('Cache-Control')).toBe('public, max-age=600');
  const body: any = await home.json();
  expect(body.schemaVersion).toBe(1);
  expect(body.tagline).toEqual({ quote: 'The best free content money can buy', attribution: 'Larry' });
  expect(body.lanes.map((l: any) => l.id)).toEqual(['free-classics', 'free-scifi-horror', 'free-feature-films']);
  expect(body.lanes.every((l: any) => l.items.length === 2)).toBe(true);

  const same = await (await get('/v1/screens/home?lanes=3&items=2')).json() as any;
  expect(same.lanes.length).toBe(3); // alias gives the same screen
  const clamped: any = await (await get('/v1/screens/series?lanes=999')).json();
  expect(clamped.lanes.length).toBe(3);
  expect(clamped.tagline).toBeUndefined(); // only home has one
  expect((await get('/v1/title/movie/abc')).status).toBe(404); // existing routes untouched
});

it('502 when every lane fails', async () => {
  vi.stubGlobal('fetch', async () => new Response('x', { status: 500 }));
  // series has curated great-tv, so use a screen made only of live lanes: simulate by limiting lanes to 1 live? movies' first lane is live
  expect((await get('/v1/screens/movies?lanes=1')).status).toBe(502);
});
