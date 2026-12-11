// test/suggestions.spec.ts
import { MAX_SUGGESTIONS, MIN_SUGGESTIONS, pickSuggestions } from '../src/lib/suggestions';
import type { Lane, LaneItem } from '../src/types/curation';

let next = 1;
const item = (free: boolean): LaneItem => ({
  tmdbId: next++,
  mediaType: 'movie',
  title: 'T',
  year: null,
  posterPath: null,
  playback: free ? { type: 'archive', id: 'a' } : { type: 'providers' },
});
const lane = (id: string, free: boolean, n: number): Lane => ({
  id,
  slug: id,
  title: id,
  type: 'manual',
  items: Array.from({ length: n }, () => item(free)),
});

describe('pickSuggestions', () => {
  const lanes = [lane('free-a', true, 12), lane('paid', false, 40), lane('free-b', true, 12)];

  it('uses only free titles when non-free are hidden, topped up to the minimum', () => {
    const out = pickSuggestions(lanes, false, () => 0);
    expect(out.length).toBe(24); // 12 + 12 from the two free lanes
    expect(out.every(i => i.playback.type === 'archive')).toBe(true);
  });

  it('uses non-free titles when they are shown, capped at the maximum', () => {
    const out = pickSuggestions(lanes, true, () => 0);
    expect(out.length).toBe(MAX_SUGGESTIONS);
    expect(out.every(i => i.playback.type === 'providers')).toBe(true);
  });

  it('falls back to free titles when there are no non-free ones', () => {
    const out = pickSuggestions([lane('f', true, 25)], true, () => 0);
    expect(out.length).toBe(25);
  });

  it('has no duplicates and handles an empty catalog', () => {
    const shared = item(true);
    const out = pickSuggestions([{ ...lane('a', true, 0), items: [shared, shared] }], false, () => 0);
    expect(out).toEqual([shared]);
    expect(pickSuggestions([], false, () => 0)).toEqual([]);
    expect(MIN_SUGGESTIONS).toBeLessThanOrEqual(MAX_SUGGESTIONS);
  });
});
