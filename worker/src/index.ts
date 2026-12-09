// worker/src/index.ts
import { reshape, type MediaType } from './reshape';

const TMDB_BASE = 'https://api.themoviedb.org/3';
const ONE_DAY = 86400;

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
  const url = `${TMDB_BASE}/${mediaType}/${id}?append_to_response=credits&language=en-US`;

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

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);

    if (request.method !== 'GET') return error(405, 'Method not allowed');

    const title = TITLE_ROUTE.exec(pathname);
    if (title) {
      const id = Number(title[2]);
      // \d+ allows "0" and huge numbers, so check the range too.
      if (!Number.isSafeInteger(id) || id <= 0) return error(400, 'Invalid id');
      return handleTitle(title[1] as MediaType, id, env);
    }

    // Future routes slot in here: /v1/home, /v1/admin/...
    return error(404, 'Not found');
  },
} satisfies ExportedHandler<Env>;