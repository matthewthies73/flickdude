// src/features/browse/homeQuery.ts
// The one definition of the home query. useHome() reads it from a screen and
// prepareApp() prefetches it at startup. Both must use this object so they
// share one cache entry.

import { queryOptions } from '@tanstack/react-query';
import { getScreen } from '../../api/curation';
import { keys } from '../../lib/queryKeys';

// How much of Home to ask the Worker for.
export const HOME_OPTIONS = { lanes: 15, items: 40 } as const;

export const homeQueryOptions = queryOptions({
  queryKey: keys.screen('home', HOME_OPTIONS),
  queryFn: () => getScreen('home', HOME_OPTIONS),
  // getScreen() already falls back to the bundled home, so a retry would only
  // make the user wait longer on a bad network.
  retry: false,
  // The Worker caches for 10 minutes, so there's no point asking more often.
  staleTime: 5 * 60 * 1000,
});
