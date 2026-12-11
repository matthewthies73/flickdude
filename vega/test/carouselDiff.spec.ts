import { diffKeys } from '../src/features/browse/carouselDiff';

// Apply the changes to a list the way the Carousel does (items only matter by position).
function apply(before: string[], after: string[], changes: ReturnType<typeof diffKeys>): string[] {
  let list = [...before];
  for (const c of changes) {
    if (c.type === 2) list.splice(c.position, c.count);
    if (c.type === 1) list.splice(c.position, 0, ...after.slice(c.position, c.position + c.count));
  }
  return list;
}

describe('diffKeys', () => {
  const cases: [string, string[], string[]][] = [
    ['nothing changed', ['a', 'b'], ['a', 'b']],
    ['a lane added at the front (My List appears)', ['a', 'b'], ['m', 'a', 'b']],
    ['a lane removed from the middle', ['a', 'b', 'c'], ['a', 'c']],
    ['several removed and added', ['a', 'b', 'c', 'd', 'e'], ['a', 'x', 'y', 'd', 'z']],
    ['everything replaced', ['a', 'b'], ['c', 'd']],
    ['reordered', ['a', 'b', 'c'], ['c', 'a', 'b']],
    ['from empty', [], ['a', 'b']],
    ['to empty', ['a', 'b'], []],
  ];
  it.each(cases)('%s', (_n, before, after) => {
    expect(apply(before, after, diffKeys(before, after))).toEqual(after);
  });

  it('is empty when nothing changed', () => {
    expect(diffKeys(['a'], ['a'])).toEqual([]);
  });

  it('reports content changes as UPDATE at the new position', () => {
    expect(diffKeys(['a', 'b'], ['m', 'a', 'b'], new Set(['b']))).toEqual([
      { type: 1, position: 0, count: 1 },
      { type: 3, position: 2, count: 1 },
    ]);
  });
});
