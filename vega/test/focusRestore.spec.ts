// test/focusRestore.spec.ts
import { cardKey, fallbackCandidates, nearIndices, type FocusInfo } from '../src/features/browse/focusRestore';
import type { Lane, LaneItem } from '../src/types/curation';

const item = (tmdbId: number): LaneItem => ({
  tmdbId,
  mediaType: 'movie',
  title: `T${tmdbId}`,
  year: null,
  posterPath: null,
  playback: { type: 'providers' },
});
const lane = (id: string, ids: number[]): Lane => ({ id, slug: id, title: id, type: 'manual', items: ids.map(item) });
const keys = (laneId: string, ids: number[]) => ids.map(i => ({ laneId, itemKey: cardKey(item(i)) }));

describe('nearIndices', () => {
  it('goes outward from the center, earlier first', () => {
    expect(nearIndices(2, 5)).toEqual([2, 1, 3, 0, 4]);
    expect(nearIndices(0, 3)).toEqual([0, 1, 2]);
  });
  it('clamps a center past the end, and handles empty', () => {
    expect(nearIndices(9, 3)).toEqual([2, 1, 0]);
    expect(nearIndices(0, 0)).toEqual([]);
  });
});

describe('fallbackCandidates', () => {
  const info = (laneId: string, laneIndex: number, itemIndex: number): FocusInfo => ({
    laneId,
    laneIndex,
    itemKey: 'gone',
    itemIndex,
  });

  it('prefers the card now in the removed slot, then its neighbours, in the same lane', () => {
    // card at index 1 of "a" was removed; "a" is now [10, 30, 40]
    const lanes = [lane('a', [10, 30, 40]), lane('b', [50])];
    const c = fallbackCandidates(lanes, info('a', 0, 1));
    expect(c.slice(0, 3)).toEqual(keys('a', [30, 10, 40]));
  });

  it('when the lane is gone, uses the lane now at that position', () => {
    // "my-list" (was lane 0) vanished; lanes are now [x, y]
    const lanes = [lane('x', [1, 2]), lane('y', [3])];
    const c = fallbackCandidates(lanes, info('my-list', 0, 0));
    expect(c[0]).toEqual(keys('x', [1])[0]);
  });

  it('is empty when there is nothing on screen', () => {
    expect(fallbackCandidates([], info('a', 0, 0))).toEqual([]);
  });
});
