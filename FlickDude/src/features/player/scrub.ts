// src/features/player/scrub.ts
// Pure rules for scrubbing (holding Left/Right on the progress bar, or the remote's
// rewind / fast-forward). No React here, so they are unit-tested.

/** Holding shorter than this is a tap: it skips a fixed step and nothing more. */
export const SCRUB_AFTER_MS = 500;
/** A gap longer than this between key events means the key was released and pressed again. */
export const HOLD_GAP_MS = 450;
/** If no key event arrives for this long, the scrub ends (in case key-up never comes). */
export const SCRUB_IDLE_MS = 450;

/** Speeds, in video seconds per real second. Each step up comes SPEED_STEP_MS after the last,
 *  counted from the first key press (scrubbing itself starts at SCRUB_AFTER_MS, at x10). */
export const SCRUB_SPEEDS = [10, 30, 60] as const;
export const SPEED_STEP_MS = 2500;

/** 0 = not scrubbing yet (a tap), then 1, 2, 3 for x10, x30, x60, by how long the key is held. */
export function scrubTier(heldMs: number): 0 | 1 | 2 | 3 {
  if (heldMs < SCRUB_AFTER_MS) return 0;
  if (heldMs < SPEED_STEP_MS) return 1;
  if (heldMs < 2 * SPEED_STEP_MS) return 2;
  return 3;
}

/** Scrub speed (video seconds per real second) for how long the key has been held; 0 for a tap. */
export function scrubSpeed(heldMs: number): number {
  const tier = scrubTier(heldMs);
  return tier === 0 ? 0 : SCRUB_SPEEDS[tier - 1]!;
}

/** Moves a scrub target by `dir` (-1 or 1) at the speed for `heldMs`, over `dtMs`, within the video. */
export function advanceScrub(target: number, dir: 1 | -1, heldMs: number, dtMs: number, duration: number): number {
  const next = target + dir * scrubSpeed(heldMs) * (dtMs / 1000);
  const end = duration > 0 ? duration : Number.MAX_SAFE_INTEGER;
  return Math.min(Math.max(0, next), end);
}
