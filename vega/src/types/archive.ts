// src/types/archive.ts
import { z } from 'zod';

// What the Worker's /v1/archive/<id>/stream returns: one playable MP4.
export const ArchiveStreamSchema = z.object({
  id: z.string().min(1),
  title: z.string().nullable(),
  // archive.org/download/... (redirects to the file's current server)
  url: z.url(),
  // Straight to the storage server; the player tries it if `url` fails.
  fallbackUrl: z.url().nullable(),
  format: z.string(),
  height: z.number().nullable(),
  sizeBytes: z.number().nullable(),
});

export type ArchiveStream = z.infer<typeof ArchiveStreamSchema>;
