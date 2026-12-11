// src/api/search.ts
// Search calls to our Worker. No React in this file.
import type { z } from 'zod';
import { API_BASE_URL } from '../config';
import { AskResponseSchema, SearchResponseSchema, type AskResponse, type SearchResponse } from '../types/search';
import { ApiError, getJson } from './http';

function parse<T extends z.ZodType>(schema: T, body: unknown, what: string): z.infer<T> {
  const result = schema.safeParse(body);
  if (!result.success) {
    const detail = result.error.issues.map(i => `${i.path.join('.') || '(root)'}: ${i.message}`).join('; ');
    throw new ApiError(`Unexpected ${what} response: ${detail}`, 'parse');
  }
  return result.data;
}

/** Plain search: titles, plus a person's best-known titles. */
export async function searchTitles(query: string): Promise<SearchResponse> {
  const body = await getJson(`${API_BASE_URL}/v1/search?q=${encodeURIComponent(query)}`);
  return parse(SearchResponseSchema, body, 'search');
}

// The agent makes several lookups, so it gets longer than other calls.
const ASK_TIMEOUT_MS = 45_000;

/** Ask in plain language ("free films John Carpenter directed"). */
export async function askAgent(query: string): Promise<AskResponse> {
  const body = await getJson(`${API_BASE_URL}/v1/ask?q=${encodeURIComponent(query)}`, ASK_TIMEOUT_MS);
  return parse(AskResponseSchema, body, 'ask');
}
