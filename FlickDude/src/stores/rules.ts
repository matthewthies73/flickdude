// src/stores/rules.ts
// The decisions behind "Continue Watching" and "My List", as plain functions with
// no storage or React in them, so they are easy to test.
import type { LaneItem, MediaType } from '../types/curation';

// Watched less than this: not worth a "resume" prompt.
export const MIN_RESUME_SECONDS = 30;
// Past this share of the film, or this close to the end (credits), it counts as finished.
export const FINISHED_FRACTION = 0.95;
export const FINISHED_TAIL_SECONDS = 90;
// Resume a few seconds early so you can find your place.
export const RESUME_BACKUP_SECONDS = 5;
// Continue Watching keeps only the most recent titles.
export const MAX_PROGRESS_ENTRIES = 20;

export type ProgressEntry = {
  item: LaneItem;
  positionSec: number;
  durationSec: number;
  updatedAt: number; // ms since 1970
};

export type ProgressVerdict = 'save' | 'clear' | 'ignore';

export const titleKey = (mediaType: MediaType, tmdbId: number): string => `${mediaType}-${tmdbId}`;

// What to do with a playback position: remember it, forget it (finished), or do nothing.
export function judgeProgress(positionSec: number, durationSec: number): ProgressVerdict {
  if (!Number.isFinite(positionSec) || positionSec < MIN_RESUME_SECONDS) return 'ignore';
  if (
    Number.isFinite(durationSec) &&
    durationSec > 0 &&
    (positionSec / durationSec >= FINISHED_FRACTION || durationSec - positionSec <= FINISHED_TAIL_SECONDS)
  ) {
    return 'clear';
  }
  return 'save';
}

export const resumeAt = (positionSec: number): number => Math.max(0, positionSec - RESUME_BACKUP_SECONDS);

// Keep the `max` most recently updated entries.
export function pruneProgress(
  entries: Record<string, ProgressEntry>,
  max: number = MAX_PROGRESS_ENTRIES,
): Record<string, ProgressEntry> {
  const keys = Object.keys(entries);
  if (keys.length <= max) return entries;
  const keep = keys.sort((a, b) => entries[b]!.updatedAt - entries[a]!.updatedAt).slice(0, max);
  return Object.fromEntries(keep.map(k => [k, entries[k]!]));
}

// Add the title at the front, or remove it if it's already there.
export function toggleTitle(list: LaneItem[], item: LaneItem): LaneItem[] {
  const key = titleKey(item.mediaType, item.tmdbId);
  return list.some(i => titleKey(i.mediaType, i.tmdbId) === key)
    ? list.filter(i => titleKey(i.mediaType, i.tmdbId) !== key)
    : [item, ...list];
}
