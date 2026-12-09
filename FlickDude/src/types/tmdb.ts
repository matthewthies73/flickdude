// src/types/tmdb.ts
// Mirrors worker/src/reshape.ts (TitleDetails). If you change one, change the other.
import { z } from 'zod';
import { MediaTypeSchema } from './curation'; // reuse, don't redefine


// Image paths from TMDB always start with "/". Checking it here catches
// a bad payload at the boundary, not as a broken image later.
const imagePath = z.string().startsWith('/').nullable();

export const CastMemberSchema = z.object({
  name: z.string().min(1),
  character: z.string().nullable(),
  profilePath: imagePath,
});

export const TitleDetailsSchema = z.object({
  schemaVersion: z.literal(1),
  tmdbId: z.number().int().positive(),
  mediaType: MediaTypeSchema,
  title: z.string().min(1),
  year: z.number().int().nullable(),
  overview: z.string(), // may be "" (TMDB has no overview for some titles)
  runtimeMinutes: z.number().int().positive().nullable(),
  seasons: z.number().int().positive().nullable(),
  genres: z.array(z.string()),
  backdropPath: imagePath,
  posterPath: imagePath,
  cast: z.array(CastMemberSchema),
});

export type CastMember = z.infer<typeof CastMemberSchema>;
export type TitleDetails = z.infer<typeof TitleDetailsSchema>;

