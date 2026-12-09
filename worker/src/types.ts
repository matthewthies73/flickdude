// worker/src/types.ts
// The response contract. It mirrors FlickDude/src/types/curation.ts (the app
// validates responses with Zod there), so change both together.

import type { MediaType } from './reshape';
export type { MediaType };

export type Playback = { type: 'archive'; id: string } | { type: 'providers' };

export type LaneItem = {
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  year: number | null;
  posterPath: string | null;
  playback: Playback;
};

export type Lane = {
  id: string;
  slug: string;
  title: string;
  // The app skips lane types it doesn't know, so a new type is safe to add here
  // before the app can render it.
  type: string;
  items: LaneItem[];
};

// A short line shown beside the logo: a quote and, optionally, who said it.
export type Tagline = {
  quote: string;
  attribution?: string;
};

export type ScreenResponse = {
  schemaVersion: 1;
  version: string;
  publishedAt: string;
  lanes: Lane[];
  /** Only when the screen has one. */
  tagline?: Tagline;
};
