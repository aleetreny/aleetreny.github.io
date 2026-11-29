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
export function advance(bed: Bed, direction: number, attempts: number) {
  const { heights, random } = bed;
  const wind = winds[direction];
  for (let i = 0; i < attempts; i += 1) {
    let x = random() * WIDTH | 0;
    let y = random() * HEIGHT | 0;
    const source = at(x, y);
    if (!heights[source] || sheltered(heights, x, y, wind)) continue;
    heights[stableSite(heights, source, 1)] -= 1;
    let target = source;
    for (let hop = 0; hop < WIDTH; hop += 1) {
      x += wind.hopX;
      y += wind.hopY;
      const gx = Math.round(x);
      const gy = Math.round(y);
      target = at(gx, gy);
      if (random() < (heights[target] ? 0.6 : 0.4) || sheltered(heights, gx, gy, wind)) break;
    }
    heights[stableSite(heights, target, -1)] += 1;
  }
}
