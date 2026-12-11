// src/api/seasons.ts
// One season's episodes, from our Worker.
import { API_BASE_URL } from '../config';
import { SeasonSchema, type Season } from '../types/season';
import { ApiError, getJson } from './http';

export async function getSeason(tmdbId: number, season: number): Promise<Season> {
  const body = await getJson(`${API_BASE_URL}/v1/title/tv/${tmdbId}/season/${season}`);
  const result = SeasonSchema.safeParse(body);
  if (!result.success) {
    const detail = result.error.issues
      .map(issue => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('; ');
    throw new ApiError(`Unexpected season response: ${detail}`, 'parse');
  }
  return result.data;
}
