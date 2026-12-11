// src/types/season.ts
// One season of a TV show: what the Worker's GET /v1/title/tv/<id>/season/<n> returns.
import { z } from 'zod';

export const EpisodeSchema = z.object({
  number: z.number().int().positive(),
  name: z.string(),
  overview: z.string(),
  runtimeMinutes: z.number().int().positive().nullable(),
  stillPath: z.string().startsWith('/').nullable(),
  airDate: z.string().nullable(),
  // The Internet Archive item to stream, or null when there is no free copy.
  archiveId: z.string().min(1).nullable(),
});

export const SeasonSchema = z.object({
  schemaVersion: z.literal(1),
  tmdbId: z.number().int().positive(),
  season: z.number().int().positive(),
  name: z.string(),
  episodes: z.array(EpisodeSchema),
});

export type Episode = z.infer<typeof EpisodeSchema>;
export type Season = z.infer<typeof SeasonSchema>;
