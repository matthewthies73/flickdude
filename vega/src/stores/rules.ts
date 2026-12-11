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

// Which episode of a show a playback position belongs to.
export type EpisodeRef = {
  season: number;
  number: number;
  name: string;
  /** Kept so "Resume" on Details can play it without loading the season first. */
  archiveId: string;
};

export type ProgressEntry = {
  item: LaneItem;
  /** TV: the episode last watched. Movies have none. */
  episode?: EpisodeRef | undefined;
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

// Where you are in one episode. `watched` stays true once you finished it.
export type EpisodeProgress = {
  positionSec: number;
  durationSec: number;
  watched: boolean;
  updatedAt: number;
};

export const MAX_EPISODE_ENTRIES = 500;

export const episodeKey = (tmdbId: number, season: number, episode: number): string =>
  `tv-${tmdbId}-s${season}e${episode}`;

// A new position for one episode. Barely started: unchanged. Finished: watched, position reset.
export function nextEpisodeProgress(
  previous: EpisodeProgress | undefined,
  positionSec: number,
  durationSec: number,
  now: number,
): EpisodeProgress | undefined {
  const verdict = judgeProgress(positionSec, durationSec);
  if (verdict === 'ignore') return previous;
  if (verdict === 'clear') return { positionSec: 0, durationSec, watched: true, updatedAt: now };
  return { positionSec, durationSec, watched: previous?.watched ?? false, updatedAt: now };
}

// Keep the `max` most recently updated episodes.
export function pruneEpisodes(
  entries: Record<string, EpisodeProgress>,
  max: number = MAX_EPISODE_ENTRIES,
): Record<string, EpisodeProgress> {
  const keys = Object.keys(entries);
  if (keys.length <= max) return entries;
  const keep = keys.sort((a, b) => entries[b]!.updatedAt - entries[a]!.updatedAt).slice(0, max);
  return Object.fromEntries(keep.map(k => [k, entries[k]!]));
}

// The episode to offer as "next up": the first one not yet watched, in season order.
// `episodes` is every episode the app knows, as {season, number} in play order.
export function firstUnwatched(
  tmdbId: number,
  episodes: { season: number; number: number }[],
  progress: Record<string, EpisodeProgress>,
): { season: number; number: number } | null {
  return episodes.find(e => !progress[episodeKey(tmdbId, e.season, e.number)]?.watched) ?? null;
}

// How far through (0 to 1) for a progress bar. 0 when unknown.
export function progressFraction(positionSec: number, durationSec: number): number {
  if (!Number.isFinite(positionSec) || !Number.isFinite(durationSec) || durationSec <= 0) return 0;
  return Math.min(1, Math.max(0, positionSec / durationSec));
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
