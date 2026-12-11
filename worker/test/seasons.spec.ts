import { expect, it } from 'vitest';
import { shapeSeason } from '../src/seasons';
import { seasonListOf } from '../src/reshape';

const raw = {
  name: 'Season 1',
  episodes: [
    { episode_number: 2, name: 'Second', overview: 'x'.repeat(500), runtime: 44, still_path: '/s2.jpg', air_date: '2008-01-27' },
    { episode_number: 1, name: '  ', overview: '', runtime: 0, still_path: null },
    { name: 'no number' },
  ],
};

it('shapes episodes in order, trims overviews, attaches archive ids', () => {
  const s = shapeSeason(1, 1, raw, { '1': { '1': { '2': 'arch-2' } } });
  expect(s.episodes.map(e => e.number)).toEqual([1, 2]);
  expect(s.episodes[0]).toMatchObject({ name: 'Episode 1', runtimeMinutes: null, stillPath: null, archiveId: null });
  expect(s.episodes[1]).toMatchObject({ name: 'Second', runtimeMinutes: 44, archiveId: 'arch-2' });
  expect(s.episodes[1]!.overview.length).toBe(400);
});

it('survives junk', () => {
  expect(shapeSeason(1, 3, null, {})).toMatchObject({ season: 3, name: 'Season 3', episodes: [] });
});

it('lists real seasons only', () => {
  expect(
    seasonListOf({ seasons: [{ season_number: 0, episode_count: 5 }, { season_number: 2, name: 'Two', episode_count: 8 }, { season_number: 1, episode_count: 0 }, { season_number: 1, name: 'One', episode_count: 7 }] }),
  ).toEqual([{ number: 1, name: 'One', episodeCount: 7 }, { number: 2, name: 'Two', episodeCount: 8 }]);
});
