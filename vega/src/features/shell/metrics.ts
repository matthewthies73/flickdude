// src/features/shell/metrics.ts
// Sizes of the side menu, in one place so the menu and the screens beside it agree.
import { px, SAFE_X } from '../../theme/layout';

// The collapsed rail is built from its parts, so they can't drift apart: a thin active bar,
// a column that holds the icon (centered), and a small right margin. To change how wide the
// closed menu is, change ICON_COLUMN.
export const BAR_WIDTH = px(4);
export const ROW_MARGIN = px(8);
export const ICON_COLUMN = px(60);
/** Width of the collapsed rail. Content starts right after it. */
export const RAIL_WIDTH = BAR_WIDTH + ICON_COLUMN + ROW_MARGIN;
/** Width of the menu while it is open (it floats over the content). */
export const OPEN_WIDTH = px(440);

/**
 * Left inset for content beside the rail. The rail already uses part of the TV safe area
 * (SAFE_X from the screen edge), so only the rest is added: posters and titles then start
 * exactly at SAFE_X, not at SAFE_X + the rail.
 */
export const CONTENT_LEFT = Math.max(px(16), SAFE_X - RAIL_WIDTH);
