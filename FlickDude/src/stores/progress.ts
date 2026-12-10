// src/stores/progress.ts
// Where you stopped in each title. Saved on the device (MMKV) and used for the
// "Resume" button on Details and the "Continue Watching" lane on Home.
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { kvStorage } from '../lib/storage';
import type { LaneItem, MediaType } from '../types/curation';
import { judgeProgress, pruneProgress, titleKey, type ProgressEntry } from './rules';

type ProgressState = {
  entries: Record<string, ProgressEntry>;
  /** Remember (or, if finished, forget) where playback is. Cheap to call often. */
  record: (item: LaneItem, positionSec: number, durationSec: number) => void;
  clear: (mediaType: MediaType, tmdbId: number) => void;
};

export const useProgress = create<ProgressState>()(
  persist(
    set => ({
      entries: {},

      record: (item, positionSec, durationSec) => {
        const verdict = judgeProgress(positionSec, durationSec);
        if (verdict === 'ignore') return;
        const key = titleKey(item.mediaType, item.tmdbId);

        set(state => {
          if (verdict === 'clear') {
            if (!(key in state.entries)) return state;
            const { [key]: _finished, ...rest } = state.entries;
            return { entries: rest };
          }
          return {
            entries: pruneProgress({
              ...state.entries,
              [key]: { item, positionSec, durationSec, updatedAt: Date.now() },
            }),
          };
        });
      },

      clear: (mediaType, tmdbId) =>
        set(state => {
          const key = titleKey(mediaType, tmdbId);
          if (!(key in state.entries)) return state;
          const { [key]: _removed, ...rest } = state.entries;
          return { entries: rest };
        }),
    }),
    {
      name: 'flickdude.progress',
      version: 1, // bump (and add `migrate`) if the saved shape ever changes
      storage: createJSONStorage(() => kvStorage),
      partialize: state => ({ entries: state.entries }),
    },
  ),
);
