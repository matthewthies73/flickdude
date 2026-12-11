// src/features/browse/carouselDiff.ts
// A Carousel is not told about new data by getting a new adapter: it only redraws what it
// is told changed (ref.notifyDataChange). Without that, adding a title to My List left the home
// lanes half drawn. This turns "the keys were [a,b,c], now they are [a,c,d]" into those changes.
// Pure, so it's easy to test. Type numbers match CarouselDataChangeType (ADD=1, REMOVE=2, UPDATE=3).

export type KeyChange = { type: 1 | 2 | 3; position: number; count: number };

const ADD = 1;
const REMOVE = 2;
const UPDATE = 3;

/**
 * Changes that turn `before` into `after`. Both lists are item keys, in order.
 * `changed` lists keys that stayed but whose content is different (reported as UPDATE).
 * Removals come first (last to first), then additions (first to last), so each position is
 * right at the moment that change is applied.
 */
export function diffKeys(before: string[], after: string[], changed: ReadonlySet<string> = new Set()): KeyChange[] {
  const beforeSet = new Set(before);
  const afterSet = new Set(after);
  const kept = before.filter(k => afterSet.has(k));
  const keptAfter = after.filter(k => beforeSet.has(k));

  // Kept items swapped places: simplest correct answer is to replace everything.
  if (kept.length !== keptAfter.length || kept.some((k, i) => k !== keptAfter[i])) {
    const out: KeyChange[] = [];
    if (before.length > 0) out.push({ type: REMOVE, position: 0, count: before.length });
    if (after.length > 0) out.push({ type: ADD, position: 0, count: after.length });
    return out;
  }

  const out: KeyChange[] = [];

  // Removals, from the end so earlier positions stay valid. Neighbours merge into one change.
  for (let i = before.length - 1; i >= 0; i--) {
    if (afterSet.has(before[i]!)) continue;
    let start = i;
    while (start > 0 && !afterSet.has(before[start - 1]!)) start--;
    out.push({ type: REMOVE, position: start, count: i - start + 1 });
    i = start;
  }

  // Additions, from the front: after the removals, everything before `i` is already in place.
  for (let i = 0; i < after.length; i++) {
    if (beforeSet.has(after[i]!)) continue;
    let end = i;
    while (end + 1 < after.length && !beforeSet.has(after[end + 1]!)) end++;
    out.push({ type: ADD, position: i, count: end - i + 1 });
    i = end;
  }

  // Content changes, at their final positions.
  after.forEach((k, i) => {
    if (changed.has(k) && beforeSet.has(k)) out.push({ type: UPDATE, position: i, count: 1 });
  });

  return out;
}
