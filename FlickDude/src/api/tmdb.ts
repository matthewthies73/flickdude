// src/api/tmdb.ts
// Title metadata. Despite the name, the app never talks to TMDB directly:
// it asks our Worker, which holds the TMDB token.
import { API_BASE_URL } from '../config';
import { TitleDetailsSchema, type TitleDetails } from '../types/tmdb';
import type { MediaType } from '../types/curation';
import { ApiError, getJson } from './http';

export async function getTitleDetails(
  mediaType: MediaType,
  id: number,
): Promise<TitleDetails> {
  // mediaType is a 'movie' | 'tv' union and id is a number,
  // so nothing here needs URL-encoding.
  const body = await getJson(`${API_BASE_URL}/v1/title/${mediaType}/${id}`);

  const result = TitleDetailsSchema.safeParse(body);
  if (!result.success) {
    const detail = result.error.issues
      .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('; ');
    throw new ApiError(`Unexpected title response: ${detail}`, 'parse');
  }
  return result.data;
}