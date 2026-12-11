// src/types/search.ts
// Responses from the Worker's /v1/search and /v1/ask routes. Cards are the same LaneItems
// the lanes use, so they open Details like any other poster.
import { z } from 'zod';
import { LaneItemSchema } from './curation';

export const SearchResponseSchema = z.object({
  query: z.string(),
  results: z.array(LaneItemSchema),
});
export type SearchResponse = z.infer<typeof SearchResponseSchema>;

export const AskResponseSchema = z.object({
  query: z.string(),
  /** A short plain-text answer to show above the cards. */
  answer: z.string(),
  results: z.array(LaneItemSchema),
});
export type AskResponse = z.infer<typeof AskResponseSchema>;
