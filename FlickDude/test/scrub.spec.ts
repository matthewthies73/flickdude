import { advanceScrub, scrubSpeed } from '../src/features/player/scrub';

describe('scrubSpeed', () => {
  it('is zero for a tap and speeds up the longer the key is held', () => {
    expect(scrubSpeed(100)).toBe(0);
    expect(scrubSpeed(600)).toBeLessThan(scrubSpeed(2000));
    expect(scrubSpeed(2000)).toBeLessThan(scrubSpeed(4000));
    expect(scrubSpeed(4000)).toBeLessThan(scrubSpeed(8000));
  });
});

describe('advanceScrub', () => {
  it('moves forward and back by speed x time', () => {
    expect(advanceScrub(100, 1, 1000, 500, 7200)).toBe(130); // 60 s/s for half a second
    expect(advanceScrub(100, -1, 1000, 500, 7200)).toBe(70);
  });
  it('stays inside the video', () => {
    expect(advanceScrub(10, -1, 6000, 1000, 7200)).toBe(0);
    expect(advanceScrub(7190, 1, 6000, 1000, 7200)).toBe(7200);
  });
  it('does not move for a tap', () => {
    expect(advanceScrub(100, 1, 200, 100, 7200)).toBe(100);
  });
});
