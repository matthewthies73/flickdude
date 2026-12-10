// src/features/browse/hooks/useLocalLanes.ts
// Lanes that live on this device, not on the Worker: "Continue Watching" and
// "My List". Each appears only when it has something in it.
import { useMemo } from 'react';
import type { Lane } from '../../../types/curation';
import { useProgress } from '../../../stores/progress';
import { useWatchlist } from '../../../stores/watchlist';

export function useLocalLanes(): Lane[] {
  // Select the stored data itself (a stable reference), then build lanes in useMemo.
  // A selector that built a new array every time would re-render forever.
  const entries = useProgress(s => s.entries);
  const list = useWatchlist(s => s.items);

  return useMemo(() => {
    const lanes: Lane[] = [];

    const continuing = Object.values(entries)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map(entry => entry.item);
    if (continuing.length > 0) {
      lanes.push({
        id: 'local-continue-watching',
        slug: 'continue-watching',
        title: 'Continue Watching',
        type: 'manual',
        items: continuing,
      });
    }

    if (list.length > 0) {
      lanes.push({ id: 'local-my-list', slug: 'my-list', title: 'My List', type: 'manual', items: list });
    }

    return lanes;
  }, [entries, list]);
}
