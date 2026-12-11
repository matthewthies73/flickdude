// src/features/browse/laneLayouts.ts
// Every lane on Browse has a layout: an explicit card size and lane height. Browse is a
// vertical Carousel of lanes, and a Carousel needs each lane's height up front, so lanes
// of different heights (posters, landscape cards, a hero banner...) are defined HERE, by
// name, and nowhere else.
//
// To add a layout:
//   1. add its id to LANE_LAYOUT_IDS (src/types/curation.ts),
//   2. add an entry to LANE_LAYOUTS below (card size, gap),
//   3. if it needs a different card look, branch on `layout.id` in ContentRow's renderItem.
// A lane picks its layout with its optional `layout` field; no field means 'poster'.
import { px } from '../../theme/layout';
import type { Lane, LaneLayoutId } from '../../types/curation';

export type LaneLayout = {
  id: LaneLayoutId;
  /** Card size, design px (already scaled by px()). */
  cardWidth: number;
  cardHeight: number;
  /** Space between cards. */
  gap: number;
  /** Total height of the lane row: title + cards + focus room + space below. */
  height: number;
};

// The lane title (32 px text plus its margin), room above and below the cards for the focus
// scale, and the gap to the next lane. Shared by every layout.
// 72 (was 48): a focused card grows, and must not crowd the title above it.
export const TITLE_BLOCK = px(72);
export const FOCUS_ROOM = px(16);
export const LANE_GAP = px(32);

function define(id: LaneLayoutId, cardWidth: number, cardHeight: number, gap: number): LaneLayout {
  return { id, cardWidth, cardHeight, gap, height: TITLE_BLOCK + cardHeight + 2 * FOCUS_ROOM + LANE_GAP };
}

export const LANE_LAYOUTS: Record<LaneLayoutId, LaneLayout> = {
  // Today's tall posters.
  poster: define('poster', px(200), px(300), px(24)),
  // 16:9 cards, same size as "Others also watched" on Details.
  landscape: define('landscape', px(412), px(232), px(24)),
  // A large featured banner. PLACEHOLDER size until the Starz examples are in.
  hero: define('hero', px(1100), px(420), px(32)),
};

export const DEFAULT_LAYOUT: LaneLayoutId = 'poster';

/** The layout a lane uses. */
export function layoutFor(lane: Pick<Lane, 'layout'>): LaneLayout {
  return LANE_LAYOUTS[lane.layout ?? DEFAULT_LAYOUT];
}
