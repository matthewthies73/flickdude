import { advanceScrub, scrubSpeed, scrubTier } from '../src/features/player/scrub';

describe('scrubSpeed', () => {
  it('is zero for a tap, then x10, x30, x60, each step 2.5 s after the last', () => {
    expect(scrubSpeed(100)).toBe(0);
    expect(scrubSpeed(600)).toBe(10);
    expect(scrubSpeed(2400)).toBe(10); // scrubbing starts at 0.5 s
    expect(scrubSpeed(2500)).toBe(30); // x30 at 2.5 s from the first press
    expect(scrubSpeed(4900)).toBe(30);
    expect(scrubSpeed(5000)).toBe(60); // x60 at 5 s
    expect(scrubSpeed(60000)).toBe(60); // stays at x60
  });
  it('reports the tier for the arrows', () => {
    expect([100, 600, 2500, 5000].map(scrubTier)).toEqual([0, 1, 2, 3]);
  });
});

describe('advanceScrub', () => {
  it('moves forward and back by speed x time', () => {
    expect(advanceScrub(100, 1, 1000, 500, 7200)).toBe(105); // x10 for half a second
    expect(advanceScrub(100, -1, 4000, 1000, 7200)).toBe(70); // x30 for a second
  });
  it('stays inside the video', () => {
    expect(advanceScrub(10, -1, 6000, 1000, 7200)).toBe(0);
    expect(advanceScrub(7190, 1, 6000, 1000, 7200)).toBe(7200);
  });
  it('does not move for a tap', () => {
    expect(advanceScrub(100, 1, 200, 100, 7200)).toBe(100);
  });
});
