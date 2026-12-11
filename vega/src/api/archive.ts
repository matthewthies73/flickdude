// src/api/archive.ts
// Asks our Worker which file to play for an Internet Archive item.
// (An item holds many versions of the film; the Worker picks the best MP4.)
import { API_BASE_URL } from '../config';
import { ArchiveStreamSchema, type ArchiveStream } from '../types/archive';
import { ApiError, getJson } from './http';

export async function getArchiveStream(archiveId: string): Promise<ArchiveStream> {
  // Archive ids can contain "." and "_", never "/", but encode anyway.
  const body = await getJson(
    `${API_BASE_URL}/v1/archive/${encodeURIComponent(archiveId)}/stream`,
  );

  const result = ArchiveStreamSchema.safeParse(body);
  if (!result.success) {
    const detail = result.error.issues
      .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('; ');
    throw new ApiError(`Unexpected stream response: ${detail}`, 'parse');
  }
  return result.data;
}
