import { mulberry32 } from '../../../lib/world/rng';

export const WIDTH = 128;
export const HEIGHT = 64;
export const REPOSE = 2;
const HOP = 5;
const SHADOW_SLOPE = Math.tan(Math.PI / 12) * 3; // slabs one third of a cell high
const CARDINAL = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
export const at = (x: number, y: number) => (y & (HEIGHT - 1)) * WIDTH + (x & (WIDTH - 1));
const adjacent = Array.from({ length: WIDTH * HEIGHT }, (_, i) =>
  CARDINAL.map(([dx, dy]) => at(i % WIDTH + dx, (i / WIDTH | 0) + dy)));

const winds = Array.from({ length: 8 }, (_, direction) => {
  const angle = (direction - 2) * Math.PI / 4; // 0 is north, 2 is east
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  return {
    hopX: dx * HOP,
    hopY: dy * HOP,
    shadow: Array.from({ length: 12 }, (_, i) => ({
      x: Math.round(dx * (i + 1)),
      y: Math.round(dy * (i + 1)),
      fall: (i + 1) * SHADOW_SLOPE,
    })),
  };
});

export function createBed() {
  const random = mulberry32(1866377163);
  const heights = Uint16Array.from({ length: WIDTH * HEIGHT }, () => random() < 0.25 ? 2 : 1);
  return { heights, random };
}

type Bed = ReturnType<typeof createBed>;
export type Stone = { x: number; y: number };
export const STONE_RADIUS = 4;

function stoneAt(x: number, y: number, stone: Stone) {
  const dx = ((x - stone.x + WIDTH / 2) & (WIDTH - 1)) - WIDTH / 2;
  const dy = ((y - stone.y + HEIGHT / 2) & (HEIGHT - 1)) - HEIGHT / 2;
  return dx * dx + dy * dy <= STONE_RADIUS ** 2;
}

/** Level the bed by redistributing whole slabs across the same tray. */
export function rake(bed: Bed) {
  const { heights } = bed;
  const total = heights.reduce((sum, height) => sum + height, 0);
  const base = Math.floor(total / heights.length);
  const extras = total % heights.length;
  heights.fill(base);
  // An odd stride visits every site of the power-of-two grid exactly once.
  for (let i = 0; i < extras; i++) heights[(i * 4051) & (heights.length - 1)]++;
}

function sheltered(heights: Uint16Array, x: number, y: number, wind: typeof winds[number]) {
  const local = heights[at(x, y)];
  for (const ray of wind.shadow) {
    if (heights[at(x - ray.x, y - ray.y)] > local + ray.fall) return true;
  }
  return false;
}

function stableSite(heights: Uint16Array, start: number, gradient: 1 | -1) {
  let here = start;
  for (;;) {
    let steepest = REPOSE - 1;
    let target = here;
    for (const other of adjacent[here]) {
      const slope = gradient * (heights[other] - heights[here]);
      if (slope > steepest) {
        steepest = slope;
        target = other;
      }
    }
    if (here === target) return here;
    here = target;
  }
}

// Werner (1995) saltation on a periodic bed. Erosion and deposition move to
// the steepest neighbor when the changed slab would violate repose, which is
// equivalent to passing one vacancy/slab along the intervening slope.
const hopSteps = [1, 2, 3, 4, 5];

export function advance(bed: Bed, direction: number, attempts: number, stone?: Stone) {
  const { heights, random } = bed;
  const wind = winds[direction];
  for (let i = 0; i < attempts; i += 1) {
    let x = random() * WIDTH | 0;
    let y = random() * HEIGHT | 0;
    const source = at(x, y);
    if (!heights[source] || (stone && stoneAt(x, y, stone)) || sheltered(heights, x, y, wind)) continue;
    heights[stableSite(heights, source, 1)] -= 1;
    let target = source;
    for (let hop = 0; hop < WIDTH; hop += 1) {
      x += wind.hopX;
      y += wind.hopY;
      const gx = Math.round(x);
      const gy = Math.round(y);
      // Test the whole hop so diagonals cannot jump through the stone.
      if (stone && hopSteps.some((step) => stoneAt(
        Math.round(x - wind.hopX * (1 - step / HOP)),
        Math.round(y - wind.hopY * (1 - step / HOP)), stone,
      ))) {
        // Capture downstream of the obstacle and build a lee deposit.
        target = at(Math.round(stone.x + wind.hopX), Math.round(stone.y + wind.hopY));
        break;
      }
      target = at(gx, gy);
      if (random() < (heights[target] ? 0.6 : 0.4) || sheltered(heights, gx, gy, wind)) break;
    }
    heights[stableSite(heights, target, -1)] += 1;
  }
}
