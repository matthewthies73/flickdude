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

// Image paths are required here (unlike imagePath above): an entry without one is useless.
const requiredImagePath = z.string().startsWith('/');

// The title as stylized artwork (transparent PNG). aspectRatio = width / height.
export const LogoSchema = z.object({
  path: requiredImagePath,
  aspectRatio: z.number().positive(),
});

// "Others also watched": a similar title, shown as a landscape thumbnail.
export const RecommendationSchema = z.object({
  tmdbId: z.number().int().positive(),
  mediaType: MediaTypeSchema,
  title: z.string().min(1),
  year: z.number().int().nullable(),
  backdropPath: requiredImagePath,
});

// One streaming service (or store) that has the title, with its logo.
export const ProviderSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().min(1),
  logoPath: z.string().startsWith('/').nullable(),
});

// Where to watch (US), grouped: subscription, free, rent, buy. Data via TMDB/JustWatch.
export const ProvidersSchema = z.object({
  region: z.literal('US'),
  link: z.string().nullable(),
  stream: z.array(ProviderSchema),
  free: z.array(ProviderSchema),
  rent: z.array(ProviderSchema),
  buy: z.array(ProviderSchema),
});

export const SeasonSummarySchema = z.object({
  number: z.number().int().positive(),
  name: z.string(),
  episodeCount: z.number().int().positive(),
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
  // TV: the seasons to pick from. Older Worker responses have none.
  seasonList: z.array(SeasonSummarySchema).default([]),
  backdropPath: imagePath,
  posterPath: imagePath,
  // The fields below were added later. `.default()` lets a response from an
  // older Worker (without them) still parse instead of breaking Details.
  certification: z.string().nullable().default(null),
  logo: LogoSchema.nullable().default(null),
  directors: z.array(z.string()).default([]),
  writers: z.array(z.string()).default([]),
  creators: z.array(z.string()).default([]), // TV: "Created by"
  cast: z.array(CastMemberSchema),
  recommendations: z.array(RecommendationSchema).default([]),
  providers: ProvidersSchema.default({ region: 'US', link: null, stream: [], free: [], rent: [], buy: [] }),
});

export type SeasonSummary = z.infer<typeof SeasonSummarySchema>;
export type CastMember = z.infer<typeof CastMemberSchema>;
export type Logo = z.infer<typeof LogoSchema>;
export type Provider = z.infer<typeof ProviderSchema>;
export type Providers = z.infer<typeof ProvidersSchema>;
export type Recommendation = z.infer<typeof RecommendationSchema>;
export type TitleDetails = z.infer<typeof TitleDetailsSchema>;

