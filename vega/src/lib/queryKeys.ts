// src/lib/queryKeys.ts
// Every TanStack Query key in the app comes from here.
// One place means no typos ('home' vs 'Home') and easy invalidation later.

import type { MediaType, ScreenName } from '../types/curation';

export const keys = {
  // Options are part of the key: asking for 10 lanes and 15 lanes are different data.
  screen: (name: ScreenName, options: { lanes: number; items: number }) =>
    ['screen', name, options] as const,
  title: (mediaType: MediaType, id: number) => ['title', mediaType, id] as const,
  season: (id: number, season: number) => ['season', id, season] as const,
  archive: (archiveId: string) => ['archive', archiveId] as const,
  search: (query: string) => ['search', query] as const,
  ask: (query: string) => ['ask', query] as const,
  // Add these as you build the screens that need them:
  // providers: (id: number, region: string) => ['providers', id, region] as const,
};
