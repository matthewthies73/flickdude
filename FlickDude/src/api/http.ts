// src/api/http.ts
// The one place the app does network I/O, so timeouts and error
// handling are written once.

export type ApiErrorKind = 'network' | 'timeout' | 'http' | 'parse';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly kind: ApiErrorKind,
    readonly status?: number, // only set for kind 'http'
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const DEFAULT_TIMEOUT_MS = 10_000;

export async function getJson(
  url: string,
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) {
      // The Worker explains itself as {"error": "..."}; keep that so screens can show why.
      let reason = '';
      try {
        const body: unknown = await response.json();
        const msg = (body as { error?: unknown } | null)?.error;
        if (typeof msg === 'string') reason = ` - ${msg}`;
        else if (msg && typeof (msg as { message?: unknown }).message === 'string') reason = ` - ${(msg as { message: string }).message}`;
      } catch {
        // no JSON body (e.g. a 404 page): the status alone will do
      }
      throw new ApiError(`HTTP ${response.status}${reason}`, 'http', response.status);
    }
    // Reading the body is inside the try, so the timeout covers it too.
    return await response.json();
  } catch (e) {
    if (e instanceof ApiError) throw e;
    if (controller.signal.aborted) {
      throw new ApiError(`Timed out after ${timeoutMs} ms`, 'timeout');
    }
    if (e instanceof SyntaxError) {
      throw new ApiError('Response was not valid JSON', 'parse');
    }
    throw new ApiError('Network request failed', 'network');
  } finally {
    clearTimeout(timer);
  }
}