// src/lib/suggestions.ts
// What to suggest when My List is empty: 20 to 40 titles taken from one of the home lanes.
//  - non-free titles hidden: a lane of free titles.
//  - non-free titles shown:  a lane of titles that are NOT free (the "where to watch" ones).
import type { Lane, LaneItem } from '../types/curation';
import { isFreeItem } from './freeOnly';

export const MIN_SUGGESTIONS = 20;
export const MAX_SUGGESTIONS = 30;

const keyOf = (i: LaneItem) => `${i.mediaType}-${i.tmdbId}`;

/**
 * `random` is injected (0 <= n < 1) so tests are deterministic.
 * Picks a lane at random, then tops up from the lanes after it if it is short,
 * so the grid has at least MIN_SUGGESTIONS when the catalog has that many.
 */
export function pickSuggestions(lanes: Lane[], showNonFree: boolean, random: () => number): LaneItem[] {
  const wantFree = !showNonFree;
  const usable = lanes
    .map(lane => lane.items.filter(i => isFreeItem(i) === wantFree))
    .filter(items => items.length > 0);

  // Showing non-free but the catalog has none: fall back to free titles.
  if (usable.length === 0 && !wantFree) return pickSuggestions(lanes, false, random);
  if (usable.length === 0) return [];

  const start = Math.floor(random() * usable.length) % usable.length;
  const seen = new Set<string>();
  const out: LaneItem[] = [];
  for (let n = 0; n < usable.length && out.length < MIN_SUGGESTIONS; n++) {
    for (const item of usable[(start + n) % usable.length]!) {
      if (out.length >= MAX_SUGGESTIONS) break;
      if (!seen.has(keyOf(item))) {
        seen.add(keyOf(item));
        out.push(item);
      }
    }
  }
  return out;
}
