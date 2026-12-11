// src/features/player/scrub.ts
// Pure rules for scrubbing (holding Left/Right on the progress bar, or the remote's
// rewind / fast-forward). No React here, so they are unit-tested.

/** Holding shorter than this is a tap: it skips a fixed step and nothing more. */
export const SCRUB_AFTER_MS = 500;
/** A gap longer than this between key events means the key was released and pressed again. */
export const HOLD_GAP_MS = 450;
/** If no key event arrives for this long, the scrub ends (in case key-up never comes). */
export const SCRUB_IDLE_MS = 450;

/**
 * How fast the scrub moves, in video seconds per real second, for how long the key has been
 * held. It speeds up the longer you hold, like Starz.
 */
export function scrubSpeed(heldMs: number): number {
  if (heldMs < SCRUB_AFTER_MS) return 0;
  if (heldMs < 1500) return 60;
  if (heldMs < 3000) return 180;
  if (heldMs < 5000) return 420;
  return 900;
}

/** Moves a scrub target by `dir` (-1 or 1) at the speed for `heldMs`, over `dtMs`, within the video. */
export function advanceScrub(target: number, dir: 1 | -1, heldMs: number, dtMs: number, duration: number): number {
  const next = target + dir * scrubSpeed(heldMs) * (dtMs / 1000);
  const end = duration > 0 ? duration : Number.MAX_SAFE_INTEGER;
  return Math.min(Math.max(0, next), end);
}
