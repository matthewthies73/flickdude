// src/stores/watchlist.ts
// "My List": titles the user added with the "+" button on Details. Saved on the device.
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { kvStorage } from '../lib/storage';
import type { LaneItem } from '../types/curation';
import { toggleTitle } from './rules';

type WatchlistState = {
  /** Newest first. Each item has what a poster card needs, so Home can show it offline. */
  items: LaneItem[];
  toggle: (item: LaneItem) => void;
};

export const useWatchlist = create<WatchlistState>()(
  persist(
    set => ({
      items: [],
      toggle: item => set(state => ({ items: toggleTitle(state.items, item) })),
    }),
    {
      name: 'flickdude.watchlist',
      version: 1,
      storage: createJSONStorage(() => kvStorage),
      partialize: state => ({ items: state.items }),
    },
  ),
);
