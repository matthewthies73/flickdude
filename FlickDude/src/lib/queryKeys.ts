// src/lib/queryKeys.ts
// Every TanStack Query key in the app comes from here.
// One place means no typos ('home' vs 'Home') and easy invalidation later.

import { MediaType } from "../types/curation";

export const keys = {
  home: () => ['home'] as const,
  title: (mediaType: MediaType, id: number) => ['title', mediaType, id] as const,
  // Add these as you build the screens that need them:
  // title: (id: number) => ['title', id] as const,
  // providers: (id: number, region: string) => ['providers', id, region] as const,
  // archive: (identifier: string) => ['archive', identifier] as const,
};
