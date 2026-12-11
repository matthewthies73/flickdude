// test/rules.spec.ts
import {
  judgeProgress,
  MAX_PROGRESS_ENTRIES,
  pruneProgress,
  resumeAt,
  titleKey,
  toggleTitle,
  type ProgressEntry,
} from '../src/stores/rules';
import type { LaneItem } from '../src/types/curation';

const item = (tmdbId: number, mediaType: 'movie' | 'tv' = 'movie'): LaneItem => ({
  tmdbId,
  mediaType,
  title: `T${tmdbId}`,
  year: 1950,
  posterPath: '/p.jpg',
  playback: { type: 'archive', id: `a${tmdbId}` },
});

describe('judgeProgress', () => {
  const HOUR = 3600;
  it('ignores the first 30 seconds', () => expect(judgeProgress(29, 2 * HOUR)).toBe('ignore'));
  it('saves a position in the middle', () => expect(judgeProgress(40 * 60, 2 * HOUR)).toBe('save'));
  it('clears at 95%', () => expect(judgeProgress(0.95 * 2 * HOUR, 2 * HOUR)).toBe('clear'));
  it('clears inside the last 90 seconds', () => expect(judgeProgress(2 * HOUR - 60, 2 * HOUR)).toBe('clear'));
  it('saves when the duration is unknown', () => expect(judgeProgress(600, 0)).toBe('save'));
  it('ignores NaN', () => expect(judgeProgress(NaN, 100)).toBe('ignore'));
});

describe('resumeAt', () => {
  it('backs up 5 seconds, never below 0', () => {
    expect(resumeAt(100)).toBe(95);
    expect(resumeAt(3)).toBe(0);
  });
});

describe('toggleTitle', () => {
  it('adds at the front, then removes', () => {
    const a = toggleTitle([], item(1));
    const b = toggleTitle(a, item(2));
    expect(b.map(i => i.tmdbId)).toEqual([2, 1]);
    expect(toggleTitle(b, item(1)).map(i => i.tmdbId)).toEqual([2]);
  });
  it('treats movie and tv with the same id as different titles', () => {
    const list = toggleTitle([item(5, 'movie')], item(5, 'tv'));
    expect(list).toHaveLength(2);
    expect(titleKey('movie', 5)).not.toBe(titleKey('tv', 5));
  });
});

describe('pruneProgress', () => {
  it('keeps the most recent entries', () => {
    const entries: Record<string, ProgressEntry> = {};
    for (let i = 1; i <= MAX_PROGRESS_ENTRIES + 3; i++) {
      entries[titleKey('movie', i)] = { item: item(i), positionSec: 100, durationSec: 5000, updatedAt: i };
    }
    const kept = pruneProgress(entries);
    expect(Object.keys(kept)).toHaveLength(MAX_PROGRESS_ENTRIES);
    expect(kept[titleKey('movie', 1)]).toBeUndefined(); // oldest dropped
    expect(kept[titleKey('movie', MAX_PROGRESS_ENTRIES + 3)]).toBeDefined();
  });
});

import { progressFraction } from '../src/stores/rules';
describe('progressFraction', () => {
  it('is how far through, clamped, and 0 when unknown', () => {
    expect(progressFraction(30, 120)).toBe(0.25);
    expect(progressFraction(200, 120)).toBe(1);
    expect(progressFraction(30, 0)).toBe(0);
    expect(progressFraction(NaN, 120)).toBe(0);
  });
});
