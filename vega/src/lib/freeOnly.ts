// src/lib/freeOnly.ts
// "Free" = playable in the app (Internet Archive). Everything else only says where to watch.
import type { Lane, LaneItem } from '../types/curation';

export const isFreeItem = (item: LaneItem): boolean => item.playback.type === 'archive';

/** With showNonFree off: drop non-free titles, then any lane left empty. */
export function applyFreeFilter(lanes: Lane[], showNonFree: boolean): Lane[] {
  if (showNonFree) return lanes;
  return lanes
    .map(lane => ({ ...lane, items: lane.items.filter(isFreeItem) }))
    .filter(lane => lane.items.length > 0);
}
