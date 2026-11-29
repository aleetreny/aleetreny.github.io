import { describe, expect, it } from 'vitest';
import { findGlider, generation, PATTERNS, SIZE, stamp, type Cell } from './model';

const GLIDERS = [
  ['.#.', '..#', '###'], ['#..', '#.#', '##.'], ['###', '#..', '.#.'], ['.##', '#.#', '..#'],
  ['.#.', '#..', '###'], ['##.', '#.#', '#..'], ['###', '..#', '.#.'], ['..#', '#.#', '.##'],
];

describe('B3/S23 Life on a torus', () => {
  it.each(GLIDERS.map((rows) => [rows.join('/')]))('detects %s across a wrap for all four phases', (example) => {
    const cells = example.split('/').flatMap((row, y) =>
      [...row].flatMap((char, x): Cell[] => char === '#' ? [[x, y]] : []));
    let grid = new Uint8Array(SIZE * SIZE);
    let next = grid.slice();
    stamp(grid, cells, SIZE - 2, SIZE - 1);
    for (let tick = 0; tick < 4; tick++) {
      expect(findGlider(grid)).toHaveLength(5);
      generation(grid, next);
      [grid, next] = [next, grid];
    }
  });

  it('advances a wrapped blinker and rejects other stamps and a full board', () => {
    const grid = new Uint8Array(SIZE * SIZE), next = grid.slice();
    stamp(grid, [[0, 0], [1, 0], [2, 0]], SIZE - 2, 0);
    generation(grid, next);
    expect([...next.entries()].filter(([, alive]) => alive).map(([i]) => i)).toEqual([25, 51, 675]);
    for (const pattern of [PATTERNS.lwss, PATTERNS.r]) {
      grid.fill(0);
      stamp(grid, pattern, 0, 0);
      expect(findGlider(grid)).toBeUndefined();
    }
    expect(findGlider(grid.fill(1))).toBeUndefined();
  });
});
