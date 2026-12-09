// worker/src/screens.ts
// Which lanes each screen shows, and in what order.
//
// `order` is explicit: lanes are sorted by it, lowest first. Use gaps of 10 so
// there is always room to slot a lane in between. To pin a lane:
//   first   give it an order lower than everything else (0, or -1)
//   last    give it an order higher than everything else (1000)
// Equal orders keep the order they are written in. `enabled: false` hides a lane
// without deleting its line.

import { LANE_BY_ID, type LaneDefinition } from './lanes';
import type { Tagline } from './types';

export type Placement = {
  /** A lane id from lanes.ts. */
  lane: string;
  order: number;
  enabled?: boolean;
};

export const SCREENS = {
  home: [
    { lane: 'free-classics', order: 10 },
    { lane: 'free-scifi-horror', order: 20 },
    { lane: 'free-feature-films', order: 30 },
    { lane: 'staff-picks', order: 40 },
    { lane: 'great-tv', order: 50 },
    { lane: 'trending-movies', order: 60 },
    { lane: 'trending-tv', order: 70 },
    { lane: 'top-rated-movies', order: 80 },
    { lane: 'scifi', order: 90 },
    { lane: 'horror', order: 100 },
    { lane: 'comedy', order: 110 },
    { lane: 'animation', order: 120 },
    { lane: 'documentaries', order: 130 },
    { lane: 'action-80s', order: 140 },
    { lane: 'tv-scifi-fantasy', order: 150 },
  ],
  movies: [
    { lane: 'trending-movies', order: 10 },
    { lane: 'top-rated-movies', order: 20 },
    { lane: 'scifi', order: 30 },
    { lane: 'horror', order: 40 },
    { lane: 'comedy', order: 50 },
    { lane: 'animation', order: 60 },
    { lane: 'documentaries', order: 70 },
    { lane: 'action-80s', order: 80 },
    { lane: 'free-feature-films', order: 90 },
  ],
  series: [
    { lane: 'trending-tv', order: 10 },
    { lane: 'great-tv', order: 20 },
    { lane: 'tv-scifi-fantasy', order: 30 },
  ],
} satisfies Record<string, Placement[]>;

export type ScreenId = keyof typeof SCREENS;

// The line shown beside the logo at the top of a screen. Edit it here and
// redeploy; screens without an entry show no tagline.
export const TAGLINES: Partial<Record<ScreenId, Tagline>> = {
  home: { quote: 'The best free content money can buy', attribution: 'Larry' },
};

export const isScreenId = (name: string): name is ScreenId => Object.hasOwn(SCREENS, name);

/** The lane definitions for a screen: enabled ones, sorted by `order`. */
export function lanesForScreen(screen: ScreenId): LaneDefinition[] {
  const placements: Placement[] = SCREENS[screen];
  return placements
    .filter(p => p.enabled !== false)
    .sort((a, b) => a.order - b.order) // stable: ties keep their written order
    .map(p => {
      const lane = LANE_BY_ID.get(p.lane);
      if (!lane) throw new Error(`screen "${screen}" places unknown lane "${p.lane}"`);
      return lane;
    });
}
