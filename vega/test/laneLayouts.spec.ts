import { LANE_LAYOUTS, layoutFor, TITLE_BLOCK, FOCUS_ROOM, LANE_GAP } from '../src/features/browse/laneLayouts';
import { LANE_LAYOUT_IDS } from '../src/types/curation';

describe('lane layouts', () => {
  it('defines every layout id, with a consistent lane height', () => {
    for (const id of LANE_LAYOUT_IDS) {
      const l = LANE_LAYOUTS[id];
      expect(l.id).toBe(id);
      expect(l.height).toBe(TITLE_BLOCK + l.cardHeight + 2 * FOCUS_ROOM + LANE_GAP);
    }
  });
  it('uses poster when a lane names no layout', () => {
    expect(layoutFor({}).id).toBe('poster');
    expect(layoutFor({ layout: 'landscape' }).id).toBe('landscape');
  });
  it('taller cards make taller lanes', () => {
    expect(LANE_LAYOUTS.landscape.height).toBeLessThan(LANE_LAYOUTS.poster.height);
    expect(LANE_LAYOUTS.hero.height).toBeGreaterThan(LANE_LAYOUTS.landscape.height);
  });
});
