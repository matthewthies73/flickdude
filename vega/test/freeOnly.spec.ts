// test/freeOnly.spec.ts
import { applyFreeFilter, isFreeItem } from '../src/lib/freeOnly';
import type { Lane, LaneItem } from '../src/types/curation';

const item = (tmdbId: number, free: boolean): LaneItem => ({
  tmdbId,
  mediaType: 'movie',
  title: `T${tmdbId}`,
  year: null,
  posterPath: null,
  playback: free ? { type: 'archive', id: `a${tmdbId}` } : { type: 'providers' },
});
const lane = (id: string, items: LaneItem[]): Lane => ({ id, slug: id, title: id, type: 'manual', items });

describe('applyFreeFilter', () => {
  const lanes = [lane('mixed', [item(1, true), item(2, false)]), lane('paid', [item(3, false)])];

  it('returns the lanes untouched when non-free titles are allowed', () => {
    expect(applyFreeFilter(lanes, true)).toBe(lanes);
  });

  it('drops non-free titles, and lanes left empty', () => {
    const out = applyFreeFilter(lanes, false);
    expect(out.map(l => l.id)).toEqual(['mixed']);
    expect(out[0]!.items.map(i => i.tmdbId)).toEqual([1]);
  });

  it('treats only archive playback as free', () => {
    expect(isFreeItem(item(1, true))).toBe(true);
    expect(isFreeItem(item(2, false))).toBe(false);
  });
});
