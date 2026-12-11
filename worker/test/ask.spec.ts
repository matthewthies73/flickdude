import { afterEach, expect, it, vi } from 'vitest';
import worker from '../src/index';
import { runAsk } from '../src/ask';

afterEach(() => vi.unstubAllGlobals());

const tool = (id: string, name: string, input: unknown) => ({ type: 'tool_use', id, name, input });
const anthropic = (...content: unknown[]) => new Response(JSON.stringify({ content }));
const person = { id: 7, name: 'Pat', known_for_department: 'Directing', known_for: [] };
const credit = (id: number, popularity: number, extra: object = {}) => ({ id, media_type: 'movie', title: `F${id}`, release_date: '1980-01-01', poster_path: `/p${id}.jpg`, popularity, ...extra });

// Replays: model asks for people, then credits, then finishes. TMDB answers in between.
function scripted(modelTurns: Response[]) {
  const calls: { url: string; body?: any }[] = [];
  const f = async (url: string, init?: RequestInit) => {
    calls.push({ url, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    if (url.startsWith('https://api.anthropic.com')) return modelTurns.shift()!;
    if (url.includes('/search/person')) return new Response(JSON.stringify({ results: [person] }));
    if (url.includes('/combined_credits')) {
      return new Response(JSON.stringify({ crew: [credit(1, 5, { job: 'Director' }), credit(2, 9, { job: 'Writer' }), credit(3, 7, { job: 'Director' })], cast: [] }));
    }
    return new Response('{}', { status: 404 });
  };
  return { f: f as unknown as typeof fetch, calls };
}

it('runs the tool loop and returns only titles the tools showed', async () => {
  const { f, calls } = scripted([
    anthropic(tool('a', 'search_people', { query: 'pat' })),
    anthropic(tool('b', 'get_person_credits', { person_id: 7, role: 'crew', job: 'Director' })),
    anthropic(tool('c', 'show_results', { answer: 'Pat directed these.', titles: [{ tmdb_id: 3, media_type: 'movie' }, { tmdb_id: 1, media_type: 'movie' }, { tmdb_id: 999, media_type: 'movie' }, { tmdb_id: 1, media_type: 'movie' }] })),
  ]);
  const out = await runAsk('films pat directed', { fetch: f, tmdbToken: 't', anthropicKey: 'k' });
  expect(out.answer).toBe('Pat directed these.');
  expect(out.results.map(r => r.tmdbId)).toEqual([3, 1]); // 999 was never shown to the model; duplicate dropped
  // only the Directors were offered back (job filter), most popular first
  const toolResult = calls.filter(c => c.url.startsWith('https://api.anthropic.com'))[2]!.body.messages.at(-1).content[0].content;
  expect(JSON.parse(toolResult).map((r: any) => r.tmdb_id)).toEqual([3, 1]);
});

it('uses plain text when the model skips show_results, and fails after too many turns', async () => {
  const text = scripted([anthropic({ type: 'text', text: 'Not sure.' })]);
  expect(await runAsk('x', { fetch: text.f, tmdbToken: 't', anthropicKey: 'k' })).toEqual({ query: 'x', answer: 'Not sure.', results: [] });

  const loop = scripted(Array.from({ length: 6 }, (_, i) => anthropic(tool(String(i), 'free_catalog', {}))));
  await expect(runAsk('x', { fetch: loop.f, tmdbToken: 't', anthropicKey: 'k' })).rejects.toMatchObject({ status: 502 });
});

it('free_catalog results are playable and a model cannot invent "free"', async () => {
  const { f } = scripted([
    anthropic(tool('a', 'free_catalog', {})),
    anthropic(tool('b', 'show_results', { answer: 'Free ones.', titles: [] })),
  ]);
  expect((await runAsk('free', { fetch: f, tmdbToken: 't', anthropicKey: 'k' })).results).toEqual([]);
});

it('GET /v1/ask validates, needs a key, and rate limits', async () => {
  const get = (path: string, env: object) => worker.fetch(new Request(`http://x${path}`), { TMDB_TOKEN: 't', ...env } as Env);
  expect((await get('/v1/ask', {})).status).toBe(400);
  expect((await get('/v1/ask?q=x'.concat('y'.repeat(201)), { ANTHROPIC_API_KEY: 'k' })).status).toBe(400);
  expect((await get('/v1/ask?q=hello', {})).status).toBe(503);
  const limited = { limit: async () => ({ success: false }) };
  expect((await get('/v1/ask?q=hello', { ANTHROPIC_API_KEY: 'k', ASK_LIMITER: limited })).status).toBe(429);

  vi.stubGlobal('fetch', async () => anthropic(tool('z', 'show_results', { answer: 'Hi', titles: [] })));
  const ok = await get('/v1/ask?q=hello', { ANTHROPIC_API_KEY: 'k' });
  expect(ok.status).toBe(200);
  expect(await ok.json()).toEqual({ query: 'hello', answer: 'Hi', results: [] });
});
