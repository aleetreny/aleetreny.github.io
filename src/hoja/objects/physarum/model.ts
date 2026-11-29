import { mulberry32 } from '../../../lib/world/rng';

export const GRID = 96;
export const AGENTS = 1600;
export const CENTRE = GRID / 2;
export const RADIUS = CENTRE - 2;
const HEADINGS = 64;
const SENSOR_ANGLE = 6;
const TURN_ANGLE = 5;
const SENSOR_DISTANCE = 6;
const DECAY = 0.93;
const cosine = Float32Array.from({ length: HEADINGS }, (_, i) => Math.cos(i * 2 * Math.PI / HEADINGS));
const sine = Float32Array.from({ length: HEADINGS }, (_, i) => Math.sin(i * 2 * Math.PI / HEADINGS));

const cell = (x: number, y: number) => (y | 0) * GRID + (x | 0);
const inDish = (x: number, y: number) => (x - CENTRE) ** 2 + (y - CENTRE) ** 2 < RADIUS ** 2;
const domain = new Uint8Array(GRID * GRID);
for (let i = 0; i < domain.length; i += 1) domain[i] = Number(inDish(i % GRID + 0.5, Math.floor(i / GRID) + 0.5));
const interior = Uint16Array.from(domain.keys()).filter((i) => domain[i] !== 0);
const adjacent = [-1, 1, -GRID, GRID, -GRID - 1, -GRID + 1, GRID - 1, GRID + 1];
const neighbors = Uint16Array.from({ length: interior.length * 8 }, (_, j) => {
  const i = interior[j >> 3];
  const k = i + adjacent[j & 7];
  return domain[k] ? k : i;
});

export function createCulture() {
  const random = mulberry32(2010);
  const x = new Float32Array(AGENTS);
  const y = new Float32Array(AGENTS);
  const heading = new Uint8Array(AGENTS);
  const occupied = new Uint8Array(GRID * GRID);
  const trail = new Float32Array(GRID * GRID);
  let i = 0;
  while (i < AGENTS) {
    const px = Math.fround(2 + random() * (GRID - 4));
    const py = Math.fround(2 + random() * (GRID - 4));
    const j = cell(px, py);
    if (!domain[j] || occupied[j]) continue;
    x[i] = px;
    y[i] = py;
    heading[i] = random() * HEADINGS;
    occupied[j] = 1;
    trail[j] = 0.12;
    i += 1;
  }
  const culture = { x, y, heading, occupied, random, trail, next: trail.slice(), attractant: trail.slice(), food: [] as { x: number; y: number }[] };
  placeFood(culture, 25, 34);
  placeFood(culture, 67, 27);
  placeFood(culture, 56, 69);
  return culture;
}

type Culture = ReturnType<typeof createCulture>;

export function placeFood(culture: Culture, x: number, y: number) {
  if (!inDish(x, y)) return false;
  culture.food = [...culture.food.slice(-7), { x, y }];
  for (const i of interior) {
    const px = i % GRID + 0.5;
    const py = Math.floor(i / GRID) + 0.5;
    let scent = 0;
    for (const food of culture.food) {
      scent += 1.05 * Math.exp(-((px - food.x) ** 2 + (py - food.y) ** 2) / 45);
    }
    culture.attractant[i] = scent;
  }
  return true;
}

function sample(culture: Culture, x: number, y: number, angle: number) {
  const sx = x + cosine[angle] * SENSOR_DISTANCE;
  const sy = y + sine[angle] * SENSOR_DISTANCE;
  if (!inDish(sx, sy)) return 0;
  const i = cell(sx, sy);
  return culture.trail[i] + culture.attractant[i];
}

// Jones (2010): three forward sensors, occupied-cell exclusion, successful
// moves deposit a trail. The next trail is its diffused and decayed average.
// Food is a fixed chemoattractant source. No paths between sources are given.
export function advance(culture: Culture) {
  const { x, y, heading, occupied, trail, next, random } = culture;
  for (let i = 0; i < AGENTS; i += 1) {
    let angle = heading[i];
    const px = x[i];
    const py = y[i];
    const left = sample(culture, px, py, (angle - SENSOR_ANGLE) & 63);
    const right = sample(culture, px, py, (angle + SENSOR_ANGLE) & 63);
    const forward = sample(culture, px, py, angle);
    if (forward < left || forward < right) {
      angle = (angle + (left > right ? -TURN_ANGLE : TURN_ANGLE)) & 63;
    }
    const sx = Math.fround(px + cosine[angle] * 1.05);
    const sy = Math.fround(py + sine[angle] * 1.05);
    const from = cell(px, py);
    const to = cell(sx, sy);
    if (!inDish(sx, sy) || !domain[to] || (to !== from && occupied[to])) {
      heading[i] = random() * HEADINGS;
      continue;
    }
    x[i] = sx;
    y[i] = sy;
    heading[i] = angle;
    occupied[from] = 0;
    occupied[to] = 1;
    trail[to] += 0.26;
  }
  for (let j = 0; j < interior.length; j += 1) {
    const i = interior[j];
    const p = j * 8;
    next[i] = DECAY / 12 * (4 * trail[i] + trail[neighbors[p]] + trail[neighbors[p + 1]] + trail[neighbors[p + 2]]
      + trail[neighbors[p + 3]] + trail[neighbors[p + 4]] + trail[neighbors[p + 5]] + trail[neighbors[p + 6]] + trail[neighbors[p + 7]]);
  }
  culture.trail = next;
  culture.next = trail;
}
