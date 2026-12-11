// worker/src/search.ts
// Plain search: TMDB search/multi reshaped into the same LaneItem cards the lanes use,
// so the app can show results in the usual poster grid.
import curatedJson from './data/curated.json';
import { yearOf, type MediaType } from './reshape';
import type { Lane, LaneItem, Playback } from './types';

export const MAX_QUERY_LENGTH = 80;
export const MAX_RESULTS = 40;

// Titles we can play for free: (mediaType, tmdbId) -> Internet Archive id, from the
// curated lanes. Anything else only says where to watch.
const freeIndex = new Map<string, string>();
for (const lane of (curatedJson as unknown as { lanes: Lane[] }).lanes) {
  for (const item of lane.items) {
    if (item.playback.type === 'archive') freeIndex.set(`${item.mediaType}-${item.tmdbId}`, item.playback.id);
  }
}

export function playbackFor(mediaType: MediaType, tmdbId: number): Playback {
  const archiveId = freeIndex.get(`${mediaType}-${tmdbId}`);
  return archiveId ? { type: 'archive', id: archiveId } : { type: 'providers' };
}

const str = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null);

/** A TMDB movie/tv result as a card, or null if it can't be shown (no poster, bad id). */
export function toCard(raw: any, fallbackType?: MediaType): LaneItem | null {
  const mediaType = raw?.media_type ?? fallbackType;
  if (mediaType !== 'movie' && mediaType !== 'tv') return null;
  const tmdbId = raw?.id;
  const title = str(raw?.title) ?? str(raw?.name);
  const posterPath = str(raw?.poster_path);
  if (!Number.isInteger(tmdbId) || tmdbId <= 0 || !title || !posterPath) return null;
  return {
    tmdbId,
    mediaType,
    title,
    year: yearOf(raw.release_date ?? raw.first_air_date),
    posterPath,
    playback: playbackFor(mediaType, tmdbId),
  };
}

/**
 * search/multi results -> cards. Titles come in TMDB's order. For a person (actor, director)
 * their best-known titles are added where the person appeared, so "tom hanks" gives a
 * grid of his films.
 */
export function shapeSearch(raw: unknown): LaneItem[] {
  const results: any[] = Array.isArray((raw as any)?.results) ? (raw as any).results : [];
  const seen = new Set<string>();
  const out: LaneItem[] = [];
  const add = (card: LaneItem | null) => {
    if (!card) return;
    const key = `${card.mediaType}-${card.tmdbId}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(card);
  };
  for (const r of results) {
    if (r?.media_type === 'person') {
      for (const known of Array.isArray(r.known_for) ? r.known_for : []) add(toCard(known));
    } else {
      add(toCard(r));
    }
  }
  return out.slice(0, MAX_RESULTS);
}

/** Trimmed query, or null when empty/too long. */
export function cleanQuery(q: string | null, maxLength = MAX_QUERY_LENGTH): string | null {
  const trimmed = (q ?? '').trim().replace(/\s+/g, ' ');
  return trimmed.length > 0 && trimmed.length <= maxLength ? trimmed : null;
}
