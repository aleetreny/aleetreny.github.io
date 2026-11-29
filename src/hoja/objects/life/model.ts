export type Cell = readonly [x: number, y: number];
export const SIZE = 26;

export const PATTERNS = {
  glider: [[1, 0], [2, 1], [0, 2], [1, 2], [2, 2]],
  lwss: [[1, 0], [4, 0], [0, 1], [0, 2], [4, 2], [0, 3], [1, 3], [2, 3], [3, 3]],
  r: [[1, 0], [2, 0], [0, 1], [1, 1], [1, 2]],
} as const satisfies Record<string, readonly Cell[]>;

export const wrap = (i: number, n = SIZE) => (i % n + n) % n;
export const cellIndex = (x: number, y: number, n = SIZE) => wrap(y, n) * n + wrap(x, n);

export function stamp(grid: Uint8Array, pattern: readonly Cell[], x: number, y: number, n = SIZE) {
  for (const [dx, dy] of pattern) grid[cellIndex(x + dx, y + dy, n)] = 1;
}

export function generation(grid: Uint8Array, next: Uint8Array, n = SIZE) {
  for (let y = 0; y < n; y++) {
    const up = wrap(y - 1, n) * n;
    const row = y * n;
    const down = wrap(y + 1, n) * n;
    for (let x = 0; x < n; x++) {
      const l = wrap(x - 1, n);
      const r = wrap(x + 1, n);
      const count = grid[up + l] + grid[up + x] + grid[up + r] + grid[row + l] + grid[row + r]
        + grid[down + l] + grid[down + x] + grid[down + r];
      next[row + x] = Number(count === 3 || (count === 2 && grid[row + x] === 1));
    }
  }
}

const mask = (cells: readonly Cell[]) => cells.reduce((bits, [x, y]) => bits | (1 << (y * 3 + x)), 0);

function normalise(cells: readonly Cell[]): Cell[] {
  const minX = Math.min(...cells.map(([x]) => x));
  const minY = Math.min(...cells.map(([, y]) => y));
  return cells.map(([x, y]) => [x - minX, y - minY]);
}

function gliderMasks() {
  const masks = new Set<number>();
  let phase: readonly Cell[] = PATTERNS.glider;
  for (let tick = 0; tick < 4; tick++) {
    for (const flip of [1, -1]) {
      let rotated = phase.map(([x, y]): Cell => [x * flip, y]);
      for (let quarter = 0; quarter < 4; quarter++) {
        masks.add(mask(normalise(rotated)));
        rotated = rotated.map(([x, y]) => [-y, x]);
      }
    }
    const source = new Uint8Array(49);
    const next = source.slice();
    stamp(source, phase, 2, 2, 7);
    generation(source, next, 7);
    phase = normalise(Array.from(next.entries()).filter(([, alive]) => alive)
      .map(([i]) => [i % 7, Math.floor(i / 7)]));
  }
  return masks;
}

const GLIDER_MASKS = gliderMasks();

export function findGlider(grid: Uint8Array, n = SIZE): Cell[] | undefined {
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      let bits = 0;
      for (let dy = 0; dy < 3; dy++) {
        for (let dx = 0; dx < 3; dx++) bits |= grid[cellIndex(x + dx, y + dy, n)] << (dy * 3 + dx);
      }
      if (!GLIDER_MASKS.has(bits)) continue;
      const cells: Cell[] = [];
      for (let i = 0; i < 9; i++) {
        if (bits & (1 << i)) cells.push([wrap(x + i % 3, n), wrap(y + Math.floor(i / 3), n)]);
      }
      return cells;
    }
  }
}
