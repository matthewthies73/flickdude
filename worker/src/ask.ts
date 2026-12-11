// worker/src/ask.ts
// "Ask Flick Dude": a small Claude tool-use agent. The user asks in plain language
// ("free films John Carpenter directed"); the agent looks things up in TMDB and in our own
// free catalog, then ends by calling show_results with a short answer and the titles to show.
// The cards come back in the same shape as lanes, so they open Details like any poster.
import curatedJson from './data/curated.json';
import type { MediaType } from './reshape';
import { playbackFor, toCard } from './search';
import type { Lane, LaneItem } from './types';

export const MAX_ASK_LENGTH = 200;
export const MAX_TURNS = 6;
const MAX_ANSWER_CHARS = 400;
const MAX_RESULTS = 30;
const DEFAULT_MODEL = 'claude-haiku-5-5';
const TMDB_BASE = 'https://api.themoviedb.org/3';

export type AskResult = { query: string; answer: string; results: LaneItem[] };

export class AskError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export const SYSTEM_PROMPT = [
  'You are the search assistant inside Flick Dude, a TV catalog app. The user asks in plain language;',
  'you find titles and show them as a grid of posters.',
  '',
  'About the input: the user typed it with a TV remote on an on-screen keyboard, so it is lower case,',
  'has no punctuation, and may be short, partial or misspelled. It can be a movie or TV title (full or',
  'partial), the name of an actor, director or other crew member (full or partial), a character or genre,',
  'or a request in plain words ("free westerns", "movies like alien"). When it is ambiguous, search',
  'titles AND people, and include the best matches from both.',
  '',
  'Rules:',
  '- Use the tools. Never rely on memory for who is in what, or for availability.',
  '- For a title, use search_titles. For an actor, director or other crew, use search_people, then',
  '  get_person_credits for the person they mean.',
  '- "Free" means playable right here in Flick Dude. Only the free_catalog tool knows that, so use it when',
  '  the user asks for free titles (or just wants something to watch now). Do not call other services free.',
  '- Finish by calling show_results exactly once, with a one or two sentence answer and up to 30 titles',
  '  (tmdb_id and media_type, taken from tool results only). Put the best matches first.',
  '- If nothing matches, call show_results with an empty list and say so briefly.',
  '- Text outside show_results is never shown, so put everything the user should read in "answer".',
].join('\n');

const TOOLS = [
  {
    name: 'search_titles',
    description: 'Search movies and TV shows by name or description. Returns candidates with their TMDB id.',
    input_schema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] },
  },
  {
    name: 'search_people',
    description: 'Search for people (actors, directors, writers...) by name. Returns TMDB person ids and known titles.',
    input_schema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] },
  },
  {
    name: 'get_person_credits',
    description: 'List movies and TV shows a person worked on, most popular first.',
    input_schema: {
      type: 'object',
      properties: {
        person_id: { type: 'integer' },
        role: { type: 'string', enum: ['cast', 'crew', 'any'], description: 'cast = acted, crew = behind the camera' },
        job: { type: 'string', description: 'For crew: e.g. Director, Writer, Composer' },
      },
      required: ['person_id'],
    },
  },
  {
    name: 'free_catalog',
    description: 'The titles that can be played for free inside Flick Dude (public domain). Takes no input.',
    input_schema: { type: 'object', properties: {} },
  },
  {
    name: 'show_results',
    description: 'Finish: give the short answer and the titles to show. Call exactly once, last.',
    input_schema: {
      type: 'object',
      properties: {
        answer: { type: 'string' },
        titles: {
          type: 'array',
          items: {
            type: 'object',
            properties: { tmdb_id: { type: 'integer' }, media_type: { type: 'string', enum: ['movie', 'tv'] } },
            required: ['tmdb_id', 'media_type'],
          },
        },
      },
      required: ['answer', 'titles'],
    },
  },
];

type Block = { type: string; id?: string; name?: string; input?: any; text?: string };
type Message = { role: 'user' | 'assistant'; content: string | unknown[] };

export type AskDeps = {
  fetch: typeof fetch;
  tmdbToken: string;
  anthropicKey: string;
  model?: string | undefined;
};

const freeLane = (curatedJson as unknown as { lanes: Lane[] }).lanes;
const freeItems: LaneItem[] = (() => {
  const seen = new Set<string>();
  const out: LaneItem[] = [];
  for (const lane of freeLane) {
    for (const item of lane.items) {
      const key = `${item.mediaType}-${item.tmdbId}`;
      if (item.playback.type === 'archive' && !seen.has(key)) {
        seen.add(key);
        out.push(item);
      }
    }
  }
  return out;
})();

const brief = (c: LaneItem) => ({ tmdb_id: c.tmdbId, media_type: c.mediaType, title: c.title, year: c.year, free_here: c.playback.type === 'archive' });

export async function runAsk(query: string, deps: AskDeps): Promise<AskResult> {
  // Every title a tool showed the model, so show_results can only name real ones.
  const known = new Map<string, LaneItem>();
  const remember = (c: LaneItem | null): LaneItem | null => {
    if (c) known.set(`${c.mediaType}-${c.tmdbId}`, c);
    return c;
  };

  const tmdb = async (path: string, params: Record<string, string>): Promise<any> => {
    const qs = new URLSearchParams({ language: 'en-US', include_adult: 'false', ...params });
    const res = await deps.fetch(`${TMDB_BASE}${path}?${qs}`, {
      headers: { Authorization: `Bearer ${deps.tmdbToken}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
      cf: { cacheTtl: 3600, cacheEverything: true },
    } as RequestInit);
    if (!res.ok) throw new Error(`TMDB ${res.status}`);
    return res.json();
  };

  async function runTool(name: string, input: any): Promise<unknown> {
    switch (name) {
      case 'search_titles': {
        const data = await tmdb('/search/multi', { query: String(input?.query ?? '').slice(0, 100), page: '1' });
        const cards = (data.results ?? []).map((r: any) => remember(toCard(r))).filter(Boolean) as LaneItem[];
        return cards.slice(0, 10).map(brief);
      }
      case 'search_people': {
        const data = await tmdb('/search/person', { query: String(input?.query ?? '').slice(0, 100), page: '1' });
        return (data.results ?? []).slice(0, 5).map((p: any) => ({
          person_id: p.id,
          name: p.name,
          known_for_department: p.known_for_department,
          known_for: (p.known_for ?? []).map((k: any) => remember(toCard(k))).filter(Boolean).map((c: LaneItem) => c.title),
        }));
      }
      case 'get_person_credits': {
        const id = Number(input?.person_id);
        if (!Number.isInteger(id) || id <= 0) return { error: 'person_id must be a positive integer' };
        const data = await tmdb(`/person/${id}/combined_credits`, {});
        const role = input?.role === 'cast' || input?.role === 'crew' ? input.role : 'any';
        const job = typeof input?.job === 'string' ? input.job.toLowerCase() : null;
        const rows: any[] = [
          ...(role !== 'crew' ? (data.cast ?? []).map((r: any) => ({ ...r, _role: r.character ? `as ${r.character}` : 'cast' })) : []),
          ...(role !== 'cast'
            ? (data.crew ?? []).filter((r: any) => !job || String(r.job ?? '').toLowerCase() === job).map((r: any) => ({ ...r, _role: r.job }))
            : []),
        ].sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0));
        const out: unknown[] = [];
        const seen = new Set<string>();
        for (const r of rows) {
          const card = remember(toCard(r));
          if (!card) continue;
          const key = `${card.mediaType}-${card.tmdbId}`;
          if (seen.has(key)) continue;
          seen.add(key);
          out.push({ ...brief(card), role: r._role });
          if (out.length >= 25) break;
        }
        return out;
      }
      case 'free_catalog':
        for (const c of freeItems) remember(c);
        return freeItems.map(brief);
      default:
        return { error: `unknown tool ${name}` };
    }
  }

  const messages: Message[] = [{ role: 'user', content: `Search text typed on the TV keyboard: "${query}"` }];
  const model = deps.model ?? DEFAULT_MODEL;

  for (let turn = 0; turn < MAX_TURNS; turn++) {
    const res = await deps.fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': deps.anthropicKey, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model, max_tokens: 1024, system: SYSTEM_PROMPT, tools: TOOLS, messages }),
      signal: AbortSignal.timeout(25000),
    });
    if (res.status === 429) throw new AskError('Busy, try again shortly', 429);
    if (!res.ok) {
      // Say what Anthropic said (bad key, unknown model, no credit...): it is the first thing to check.
      let detail = '';
      try {
        const err: { error?: { message?: string } } = await res.json();
        detail = err.error?.message ? `: ${err.error.message.slice(0, 160)}` : '';
      } catch {
        // no JSON body
      }
      console.error(`ask: Anthropic returned ${res.status} for model ${model}${detail}`);
      throw new AskError(`The assistant is unavailable (Anthropic ${res.status}${detail})`, 502);
    }
    const body: { content?: Block[] } = await res.json();
    const content = body.content ?? [];
    const calls = content.filter(b => b.type === 'tool_use');

    const done = calls.find(b => b.name === 'show_results');
    if (done) {
      const answer = String(done.input?.answer ?? '').slice(0, MAX_ANSWER_CHARS);
      const results: LaneItem[] = [];
      const seen = new Set<string>();
      for (const t of Array.isArray(done.input?.titles) ? done.input.titles : []) {
        const mediaType: MediaType | null = t?.media_type === 'movie' || t?.media_type === 'tv' ? t.media_type : null;
        const key = `${mediaType}-${Number(t?.tmdb_id)}`;
        const card = known.get(key);
        // Re-derive playback from our own catalog; never trust the model for "free".
        if (mediaType && card && !seen.has(key)) {
          seen.add(key);
          results.push({ ...card, playback: playbackFor(card.mediaType, card.tmdbId) });
        }
        if (results.length >= MAX_RESULTS) break;
      }
      return { query, answer, results };
    }

    if (calls.length === 0) {
      // The model answered in text without calling show_results: use its text, no cards.
      const text = content.filter(b => b.type === 'text').map(b => b.text ?? '').join(' ').trim();
      return { query, answer: text.slice(0, MAX_ANSWER_CHARS) || 'I could not find anything for that.', results: [] };
    }

    messages.push({ role: 'assistant', content });
    const toolResults = [];
    for (const call of calls) {
      let result: unknown;
      try {
        result = await runTool(String(call.name), call.input);
      } catch {
        result = { error: 'lookup failed' };
      }
      toolResults.push({ type: 'tool_result', tool_use_id: call.id, content: JSON.stringify(result).slice(0, 20000) });
    }
    messages.push({ role: 'user', content: toolResults });
  }
  throw new AskError('The assistant took too long', 502);
}
