// src/types/curation.ts
// Schemas for the home response, built inside out:
// Playback -> LaneItem -> Lane -> HomeResponse.
// Types are inferred from the schemas, never written by hand.
// Written for Zod 4. On Zod 3, see the note on publishedAt below.

import { z } from 'zod';

// ---------------------------------------------------------------------------
// Playback: what the Play / Watch button does for an item
// ---------------------------------------------------------------------------

// Free title hosted on the Internet Archive. `id` is the archive.org
// identifier: the part of the URL after /details/.
export const ArchivePlaybackSchema = z.object({
  type: z.literal('archive'),
  id: z.string().min(1),
});

// Not playable in-app: the Details screen looks up where to watch it.
export const ProvidersPlaybackSchema = z.object({
  type: z.literal('providers'),
});

// `type` decides which of the two shapes applies.
export const PlaybackSchema = z.discriminatedUnion('type', [
  ArchivePlaybackSchema,
  ProvidersPlaybackSchema,
]);

// ---------------------------------------------------------------------------
// LaneItem: one poster in a row
// ---------------------------------------------------------------------------

export const MediaTypeSchema = z.enum(['movie', 'tv']);

export const LaneItemSchema = z.object({
  tmdbId: z.number().int().positive(),
  mediaType: MediaTypeSchema,
  title: z.string().min(1),
  // Some TMDB entries have no release date.
  year: z.number().int().nullable(),
  // Path only (e.g. "/abc123.jpg"); the app adds base URL and size.
  // Null means "show the placeholder poster".
  posterPath: z.string().startsWith('/').nullable(),
  playback: PlaybackSchema,
});

// ---------------------------------------------------------------------------
// Lane: one row on the home screen
// ---------------------------------------------------------------------------

// Lane types this build of the app knows how to render.
// The schema accepts any string for `type` so a lane the service adds later
// still parses; the app skips lanes whose type is not in this list.
export const KNOWN_LANE_TYPES = ['manual', 'rule', 'free'] as const;

// How a lane is laid out on Browse (card size and lane height). The sizes live in
// features/browse/laneLayouts.ts. Add an id here and there together.
export const LANE_LAYOUT_IDS = ['poster', 'landscape', 'hero'] as const;
export type LaneLayoutId = (typeof LANE_LAYOUT_IDS)[number];

export const LaneSchema = z.object({
  id: z.string().min(1),
  // Lowercase words separated by hyphens, e.g. "staff-picks".
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  title: z.string().min(1),
  type: z.string().min(1),
  items: z.array(LaneItemSchema).min(1),
  // Optional: older responses have none, which means 'poster'.
  layout: z.enum(LANE_LAYOUT_IDS).optional(),
});

// ---------------------------------------------------------------------------
// HomeResponse: the whole home layout
// ---------------------------------------------------------------------------

// A short line shown beside the logo: a quote and, optionally, who said it.
export const TaglineSchema = z.object({
  quote: z.string().min(1),
  attribution: z.string().min(1).optional(),
});

export const HomeResponseSchema = z.object({
  // Bump only for breaking changes. The app refuses versions it doesn't know
  // and falls back to its cached or bundled home.
  schemaVersion: z.literal(1),
  // Changes on every publish; used for ETag / "did it change?" checks.
  version: z.string().min(1),
  // ISO 8601 date-time. On Zod 3 use: z.string().datetime()
  publishedAt: z.iso.datetime(),
  lanes: z.array(LaneSchema),
  // Not every screen has one, and older responses don't send it.
  tagline: TaglineSchema.optional(),
});

// ---------------------------------------------------------------------------
// Screens: the Worker serves each one at GET /v1/screens/<name>
// ---------------------------------------------------------------------------

// Keep in step with SCREENS in worker/src/screens.ts.
export const SCREEN_NAMES = ['home', 'movies', 'series'] as const;

// ---------------------------------------------------------------------------
// Types (inferred)
// ---------------------------------------------------------------------------

export type ArchivePlayback = z.infer<typeof ArchivePlaybackSchema>;
export type Playback = z.infer<typeof PlaybackSchema>;
export type MediaType = z.infer<typeof MediaTypeSchema>;
export type LaneItem = z.infer<typeof LaneItemSchema>;
export type Lane = z.infer<typeof LaneSchema>;
export type KnownLaneType = (typeof KNOWN_LANE_TYPES)[number];
export type Tagline = z.infer<typeof TaglineSchema>;
export type HomeResponse = z.infer<typeof HomeResponseSchema>;
export type ScreenName = (typeof SCREEN_NAMES)[number];
