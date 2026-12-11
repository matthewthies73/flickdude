// src/bootstrap/prepareApp.ts
// Startup work that must finish before the splash screen is hidden.
// Today: prefetch the home screen so Browse opens with data already in the cache.
// Later, in the same place: restore persisted state (watchlist, settings).

import { homeQueryOptions } from '../features/browse/homeQuery';
import { queryClient } from '../lib/queryClient';

// The splash must never wait longer than this, whatever the network does.
const MAX_WAIT_MS = 6_000;

function timeout(ms: number): Promise<void> {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

export async function prepareApp(): Promise<void> {
  // query() fills the cache (it rejects on error, unlike the deprecated
  // prefetchQuery, so we swallow that here). getScreen() falls back to the
  // bundled home, so it normally succeeds. If the race below times out first,
  // the request keeps going and Browse's useHome() joins it.
  const prefetchHome = queryClient.query(homeQueryOptions).catch(() => {});
  await Promise.race([prefetchHome, timeout(MAX_WAIT_MS)]);
}
