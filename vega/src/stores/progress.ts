// src/stores/progress.ts
// Where you stopped in each title. Saved on the device (MMKV) and used for the
// "Resume" button on Details and the "Continue Watching" lane on Home.
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { kvStorage } from '../lib/storage';
import type { LaneItem, MediaType } from '../types/curation';
import {
  episodeKey,
  judgeProgress,
  nextEpisodeProgress,
  pruneEpisodes,
  pruneProgress,
  titleKey,
  type EpisodeProgress,
  type EpisodeRef,
  type ProgressEntry,
} from './rules';

type ProgressState = {
  entries: Record<string, ProgressEntry>;
  /** TV: where you are in each episode, by episodeKey(). */
  episodes: Record<string, EpisodeProgress>;
  /** Remember (or, if finished, forget) where playback is. Cheap to call often. */
  record: (item: LaneItem, positionSec: number, durationSec: number, episode?: EpisodeRef) => void;
  clear: (mediaType: MediaType, tmdbId: number) => void;
  /** TV: an episode played to the end (the title leaves Continue Watching). */
  finishEpisode: (item: LaneItem, episode: EpisodeRef, durationSec: number) => void;
};

export const useProgress = create<ProgressState>()(
  persist(
    set => ({
      entries: {},
      episodes: {},

      record: (item, positionSec, durationSec, episode) => {
        const verdict = judgeProgress(positionSec, durationSec);
        if (verdict === 'ignore') return;
        const key = titleKey(item.mediaType, item.tmdbId);

        set(state => {
          const now = Date.now();
          // Per-episode position (TV), kept apart from the one "Continue Watching" entry per title.
          let episodes = state.episodes;
          if (episode) {
            const ek = episodeKey(item.tmdbId, episode.season, episode.number);
            const next = nextEpisodeProgress(state.episodes[ek], positionSec, durationSec, now);
            if (next && next !== state.episodes[ek]) episodes = pruneEpisodes({ ...state.episodes, [ek]: next });
          }
          if (verdict === 'clear') {
            if (!(key in state.entries)) return episodes === state.episodes ? state : { episodes };
            const { [key]: _finished, ...rest } = state.entries;
            return { entries: rest, episodes };
          }
          return {
            entries: pruneProgress({
              ...state.entries,
              [key]: { item, episode, positionSec, durationSec, updatedAt: now },
            }),
            episodes,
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

      finishEpisode: (item, episode, durationSec) =>
        set(state => {
          const key = titleKey(item.mediaType, item.tmdbId);
          const { [key]: _removed, ...rest } = state.entries;
          const ek = episodeKey(item.tmdbId, episode.season, episode.number);
          return {
            entries: rest,
            episodes: pruneEpisodes({
              ...state.episodes,
              [ek]: { positionSec: 0, durationSec, watched: true, updatedAt: Date.now() },
            }),
          };
        }),
    }),
    {
      name: 'flickdude.progress',
      version: 1, // bump (and add `migrate`) if the saved shape ever changes
      storage: createJSONStorage(() => kvStorage),
      partialize: state => ({ entries: state.entries, episodes: state.episodes }),
    },
  ),
);
