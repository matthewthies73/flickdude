// src/features/browse/focusRestore.ts
// Where should focus go when the card you left is gone? (You removed it from My List,
// or finished it in Continue Watching.) Pure functions, so they're easy to test.
import type { Lane, LaneItem } from '../../types/curation';

// Same key the rows use (movie and TV ids can collide, so the media type is part of it).
export const cardKey = (item: LaneItem): string => `${item.mediaType}-${item.tmdbId}`;

/** What we remember about the card that last had focus. */
export type FocusInfo = {
  laneId: string;
  laneIndex: number;
  itemKey: string;
  itemIndex: number;
};

export type Candidate = { laneId: string; itemKey: string };

// 5, length 8 -> [5, 4, 6, 3, 7, 2, 1, 0]: nearest first, preferring the earlier one.
export function nearIndices(center: number, length: number): number[] {
  if (length <= 0) return [];
  const start = Math.min(Math.max(center, 0), length - 1);
  const out = [start];
  for (let d = 1; out.length < length; d++) {
    if (start - d >= 0) out.push(start - d);
    if (start + d < length) out.push(start + d);
  }
  return out;
}

// Cards to try, best first: the nearest cards in the same lane; if that lane is gone (or
// has nothing mounted), the nearest cards in the lane now sitting where it was, then the
// lanes around it.
export function fallbackCandidates(lanes: Lane[], info: FocusInfo): Candidate[] {
  const out: Candidate[] = [];
  const addLane = (lane: Lane) => {
    for (const i of nearIndices(info.itemIndex, lane.items.length)) {
      out.push({ laneId: lane.id, itemKey: cardKey(lane.items[i]!) });
    }
  };

  const same = lanes.find(l => l.id === info.laneId);
  if (same) addLane(same);

  // Other lanes, nearest to where this one was.
  for (const i of nearIndices(info.laneIndex, lanes.length)) {
    const lane = lanes[i]!;
    if (lane.id !== info.laneId) addLane(lane);
  }
  return out;
}
