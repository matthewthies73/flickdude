import { HomeResponseSchema } from '../types/curation';
import fallbackJson from '../data/homeFallback.json';
import { DroppedPart, parseHome } from './curation';

// A small, valid response. Each call returns a fresh copy, so tests can't
// leak changes into each other.
const validHome = () => ({
  schemaVersion: 1,
  version: 'test-1',
  publishedAt: '2026-12-08T00:00:00Z',
  lanes: [
    {
      id: 'staff-picks',
      slug: 'staff-picks',
      title: 'Staff Picks',
      type: 'manual',
      items: [
        {
          tmdbId: 1,
          mediaType: 'movie',
          title: 'One',
          year: 2001,
          posterPath: '/one.jpg',
          playback: { type: 'providers' },
        },
        {
          tmdbId: 2,
          mediaType: 'movie',
          title: 'Two',
          year: 2002,
          posterPath: '/two.jpg',
          playback: { type: 'archive', id: 'two_film' },
        },
      ],
    },
  ],
});

describe('parseHome (U-08)', () => {
  it('drops an item with an unknown playback type and keeps the rest of the lane', () => {
    const input = validHome();
    (input.lanes[0].items[1].playback as any) = { type: 'laserdisc' };
    const onDrop = jest.fn<void, [DroppedPart]>();

    const home = parseHome(input, { onDrop });

    expect(home.lanes).toHaveLength(1);
    expect(home.lanes[0].items.map((i) => i.tmdbId)).toEqual([1]);
    expect(onDrop).toHaveBeenCalledTimes(1);
    expect(onDrop).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'item', laneId: 'staff-picks', index: 1 }),
    );
  });

  // TODO:
});
