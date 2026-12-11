import fallbackJson from '../src/data/homeFallback.json';
import { DroppedPart, HomeParseError, parseHome } from '../src/api/curation';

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
        { tmdbId: 1, mediaType: 'movie', title: 'One', year: 2001, posterPath: '/one.jpg', playback: { type: 'providers' } },
        { tmdbId: 2, mediaType: 'movie', title: 'Two', year: 2002, posterPath: '/two.jpg', playback: { type: 'archive', id: 'two_film' } },
      ],
    },
  ],
});

describe('parseHome', () => {
  it('drops an item with an unknown playback type and keeps the rest of the lane', () => {
    const input = validHome();
    (input.lanes[0]!.items[1]!.playback as unknown) = { type: 'laserdisc' };
    const onDrop = jest.fn<void, [DroppedPart]>();

    const home = parseHome(input, { onDrop });

    expect(home.lanes).toHaveLength(1);
    expect(home.lanes[0]!.items.map(i => i.tmdbId)).toEqual([1]);
    expect(onDrop).toHaveBeenCalledTimes(1);
    expect(onDrop).toHaveBeenCalledWith(expect.objectContaining({ kind: 'item', laneId: 'staff-picks', index: 1 }));
  });

  it('drops a lane of an unknown type and keeps the others', () => {
    const input = validHome();
    input.lanes.push({ ...input.lanes[0]!, id: 'odd', slug: 'odd', type: 'hologram' });
    const onDrop = jest.fn<void, [DroppedPart]>();

    const home = parseHome(input, { onDrop });

    expect(home.lanes.map(l => l.id)).toEqual(['staff-picks']);
    expect(onDrop).toHaveBeenCalledWith(expect.objectContaining({ kind: 'lane', laneId: 'odd' }));
  });

  it('drops a lane left with no valid items', () => {
    const input = validHome();
    input.lanes[0]!.items = [{ nonsense: true } as never];
    const onDrop = jest.fn<void, [DroppedPart]>();

    expect(parseHome(input, { onDrop }).lanes).toHaveLength(0);
    expect(onDrop).toHaveBeenCalledWith(expect.objectContaining({ kind: 'lane', reason: 'no valid items' }));
  });

  it('throws for an unsupported schemaVersion', () => {
    const input = { ...validHome(), schemaVersion: 2 };
    expect(() => parseHome(input, { onDrop: jest.fn() })).toThrow(HomeParseError);
  });

  it('throws when the response has the wrong shape', () => {
    expect(() => parseHome({ hello: 'world' }, { onDrop: jest.fn() })).toThrow(HomeParseError);
  });

  it('ignores a bad tagline instead of failing', () => {
    const input = { ...validHome(), tagline: { nope: 1 } };
    expect(parseHome(input, { onDrop: jest.fn() }).tagline).toBeUndefined();
  });

  it('accepts the bundled fallback home with nothing dropped', () => {
    const onDrop = jest.fn<void, [DroppedPart]>();
    const home = parseHome(fallbackJson, { onDrop });
    expect(onDrop).not.toHaveBeenCalled();
    expect(home.lanes.length).toBeGreaterThan(0);
  });
});
