// src/utils/imageUrl.ts
// Builds TMDB image URLs from the paths stored in our data ("/abc123.jpg").
// Keeping size choice here means the data never has to change when the UI does.

const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p/';

// The poster sizes TMDB serves. A typo like 'w340' becomes a compile error.
export type PosterSize = 'w92' | 'w154' | 'w185' | 'w342' | 'w500' | 'w780' | 'original';
export type BackdropSize = 'w300' | 'w780' | 'w1280' | 'original';

// The logo sizes TMDB serves.
export type LogoSize = 'w185' | 'w300' | 'w500' | 'original';

export function logoUrl(path: string | null, size: LogoSize = 'w500'): string | null {
  return path ? `${TMDB_IMAGE_BASE}${size}${path}` : null;
}

// Streaming-service logos (Netflix, Hulu...) are small square images.
export function logoUrlForProvider(path: string | null): string | null {
  return path ? `${TMDB_IMAGE_BASE}w92${path}` : null;
}

export function posterUrl(path: string | null, size: PosterSize = 'w342'): string | null {
  return path ? `${TMDB_IMAGE_BASE}${size}${path}` : null;
}

export function backdropUrl(path: string | null, size: BackdropSize = 'w1280'): string | null {
  return path ? `${TMDB_IMAGE_BASE}${size}${path}` : null;
}
