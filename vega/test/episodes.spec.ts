import { episodeKey, firstUnwatched, nextEpisodeProgress, pruneEpisodes, type EpisodeProgress } from '../src/stores/rules';

const ep = (positionSec: number, updatedAt = 1, watched = false): EpisodeProgress => ({ positionSec, durationSec: 2600, watched, updatedAt });

describe('episode progress', () => {
  it('keys by show, season and episode', () => {
    expect(episodeKey(7, 2, 5)).toBe('tv-7-s2e5');
  });

  it('ignores a barely started episode, keeps what was there', () => {
    const before = ep(900);
    expect(nextEpisodeProgress(before, 10, 2600, 5)).toBe(before);
    expect(nextEpisodeProgress(undefined, 10, 2600, 5)).toBeUndefined();
  });

  it('saves a position, and remembers it was watched before', () => {
    expect(nextEpisodeProgress(undefined, 600, 2600, 5)).toEqual({ positionSec: 600, durationSec: 2600, watched: false, updatedAt: 5 });
    expect(nextEpisodeProgress(ep(0, 1, true), 600, 2600, 5)?.watched).toBe(true);
  });

  it('marks it watched and resets the position near the end', () => {
    expect(nextEpisodeProgress(ep(900), 2550, 2600, 9)).toEqual({ positionSec: 0, durationSec: 2600, watched: true, updatedAt: 9 });
  });

  it('prunes to the most recent', () => {
    const all = { a: ep(100, 1), b: ep(100, 3), c: ep(100, 2) };
    expect(Object.keys(pruneEpisodes(all, 2)).sort()).toEqual(['b', 'c']);
  });

  it('offers the first unwatched episode', () => {
    const list = [{ season: 1, number: 1 }, { season: 1, number: 2 }, { season: 2, number: 1 }];
    const progress = { [episodeKey(7, 1, 1)]: ep(0, 1, true), [episodeKey(7, 1, 2)]: ep(500) };
    expect(firstUnwatched(7, list, progress)).toEqual({ season: 1, number: 2 });
    progress[episodeKey(7, 1, 2)] = ep(0, 1, true);
    progress[episodeKey(7, 2, 1)] = ep(0, 1, true);
    expect(firstUnwatched(7, list, progress)).toBeNull();
  });
});
