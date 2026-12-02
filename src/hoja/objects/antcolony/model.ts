// Continuous 2D Ant Colony Optimization (stigmergic pheromone foraging) model
// for the 132 × 92 mm observation formicarium.
//
// Zero per-step allocations: all pheromone grids and ant states live in typed
// arrays so 60 fps stepping stays under 0.5 ms.

export const FORM_W = 132;
export const FORM_H = 92;

/** Inner observation arena bounding box inside the arched formicarium (mm). */
export const ARENA = { x: 8, y: 11, w: 116, h: 59 } as const;

export const GRID_W = 104;
export const GRID_H = 54;
export const ANT_COUNT = 136;
export const DEFAULT_EVAP = 0.014;
export const MIN_EVAP = 0.004;
export const MAX_EVAP = 0.04;

export type FoodPile = {
  /** Arena-normalized coordinates in grid space (0..GRID_W, 0..GRID_H) */
  gx: number;
  gy: number;
  amount: number;
  maxAmount: number;
};

export type StoneBlob = {
  gx: number;
  gy: number;
  r: number;
};

export type ColonyState = {
  nestX: number;
  nestY: number;
  /** Food-trail pheromone laid by ants returning with sugar */
  foodPher: Float32Array;
  /** Home-trail pheromone laid by scouts leaving the nest */
  homePher: Float32Array;
  /** Scratch buffer for diffusion */
  scratch: Float32Array;
  /** Solid stone obstacle mask (0 = open, 1 = wall) */
  wall: Uint8Array;
  /** Vector obstacle blobs for crisp high-DPR rendering (zero pixelated edges) */
  stones: StoneBlob[];
  /** Ant arrays */
  antX: Float32Array;
  antY: Float32Array;
  antAngle: Float32Array;
  antCarry: Uint8Array;
  antFresh: Float32Array;
  foods: FoodPile[];
  delivered: number;
  evap: number;
  rngState: number;
};

function nextRand(state: ColonyState): number {
  // Fast deterministic xorshift32
  let x = state.rngState | 0;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  state.rngState = x;
  return ((x >>> 0) % 100000) / 100000;
}

/** Whether grid cell (gx, gy) falls inside the arched dome ceiling of the formicarium. */
export function insideDome(gx: number, gy: number): boolean {
  if (gx < 1 || gx >= GRID_W - 1 || gy < 1 || gy >= GRID_H - 1) return false;
  // Gentle arch across the top edge matching the sculpted SVG formicarium silhouette
  const nx = (gx / (GRID_W - 1)) * 2 - 1; // -1..1
  const archTop = 7.5 * nx * nx;
  if (gy < archTop + 1.2) return false;
  // Soft rounded bottom corners
  const cornerDx = Math.max(0, Math.abs(nx) - 0.88) / 0.12;
  const bottomCut = GRID_H - 1.5 - 4.5 * cornerDx * cornerDx;
  return gy <= bottomCut;
}

function paintCircleWall(wall: Uint8Array, cx: number, cy: number, radius: number, value: 0 | 1) {
  const r2 = radius * radius;
  const x0 = Math.max(1, Math.floor(cx - radius));
  const x1 = Math.min(GRID_W - 2, Math.ceil(cx + radius));
  const y0 = Math.max(1, Math.floor(cy - radius));
  const y1 = Math.min(GRID_H - 2, Math.ceil(cy + radius));
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r2) {
        wall[y * GRID_W + x] = value;
      }
    }
  }
}

export function createColony(seed = 202604): ColonyState {
  const n = GRID_W * GRID_H;
  const state: ColonyState = {
    nestX: 16,
    nestY: 28,
    foodPher: new Float32Array(n),
    homePher: new Float32Array(n),
    scratch: new Float32Array(n),
    wall: new Uint8Array(n),
    stones: [],
    antX: new Float32Array(ANT_COUNT),
    antY: new Float32Array(ANT_COUNT),
    antAngle: new Float32Array(ANT_COUNT),
    antCarry: new Uint8Array(ANT_COUNT),
    antFresh: new Float32Array(ANT_COUNT),
    foods: [
      { gx: 86, gy: 24, amount: 220, maxAmount: 220 },
      { gx: 78, gy: 43, amount: 180, maxAmount: 180 },
    ],
    delivered: 0,
    evap: DEFAULT_EVAP,
    rngState: seed | 1,
  };

  // Classic Deneubourg central stone divider creating an upper shorter corridor
  // and a lower longer detour so positive pheromone feedback visibly picks the shortcut.
  for (let i = 0; i <= 14; i += 1) {
    const t = i / 14;
    const wx = 49 + Math.sin(t * Math.PI) * 3.5;
    const wy = 20 + t * 18;
    paintCircleWall(state.wall, wx, wy, 3.1, 1);
    state.stones.push({ gx: wx, gy: wy, r: 3.1 });
  }

  for (let i = 0; i < ANT_COUNT; i += 1) {
    const a = (i / ANT_COUNT) * Math.PI * 2;
    const r = 2 + (i % 5) * 0.9;
    state.antX[i] = state.nestX + Math.cos(a) * r;
    state.antY[i] = state.nestY + Math.sin(a) * r;
    state.antAngle[i] = a;
    state.antCarry[i] = 0;
    state.antFresh[i] = 1;
  }

  // Pre-warm the colony so a live foraging bridge is already shimmering on first view
  for (let s = 0; s < 170; s += 1) {
    stepColony(state);
  }
  return state;
}

export function addFoodAt(state: ColonyState, gx: number, gy: number) {
  if (!insideDome(gx, gy)) return;
  if (Math.hypot(gx - state.nestX, gy - state.nestY) < 9) return;
  // Clear a tiny pocket if placed right on a wall
  paintCircleWall(state.wall, gx, gy, 3.2, 0);
  state.stones = state.stones.filter((s) => Math.hypot(s.gx - gx, s.gy - gy) > 3.2);
  // Replenish existing nearby pile or push a new one (capped at 6 piles)
  for (const pile of state.foods) {
    if (Math.hypot(pile.gx - gx, pile.gy - gy) < 7) {
      pile.amount = Math.min(pile.maxAmount, pile.amount + 120);
      return;
    }
  }
  if (state.foods.length >= 6) state.foods.shift();
  state.foods.push({ gx, gy, amount: 180, maxAmount: 180 });
}

export function addWallAt(state: ColonyState, gx: number, gy: number) {
  if (!insideDome(gx, gy)) return;
  if (Math.hypot(gx - state.nestX, gy - state.nestY) < 9.5) return;
  // Never bury active food centers
  for (const pile of state.foods) {
    if (Math.hypot(pile.gx - gx, pile.gy - gy) < 5.2) return;
  }
  paintCircleWall(state.wall, gx, gy, 2.8, 1);
  // Append smooth vector stone blob (deduplicated nearby to stay bounded)
  const nearExisting = state.stones.some((s) => Math.hypot(s.gx - gx, s.gy - gy) < 1.1);
  if (!nearExisting && state.stones.length < 220) {
    state.stones.push({ gx, gy, r: 2.8 });
  }
  // Clear pheromone inside solid rock
  const x0 = Math.max(1, Math.floor(gx - 3));
  const x1 = Math.min(GRID_W - 2, Math.ceil(gx + 3));
  const y0 = Math.max(1, Math.floor(gy - 3));
  const y1 = Math.min(GRID_H - 2, Math.ceil(gy + 3));
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const idx = y * GRID_W + x;
      if (state.wall[idx]) {
        state.foodPher[idx] = 0;
        state.homePher[idx] = 0;
      }
    }
  }
}

function sampleField(field: Float32Array, wall: Uint8Array, gx: number, gy: number): number {
  const ix = Math.round(gx);
  const iy = Math.round(gy);
  if (!insideDome(ix, iy)) return -1;
  const idx = iy * GRID_W + ix;
  if (wall[idx]) return -1;
  return field[idx];
}

function diffuseAndDecay(field: Float32Array, scratch: Float32Array, wall: Uint8Array, evap: number) {
  const keep = Math.max(0.9, 1 - evap);
  const diff = 0.14;
  const selfW = 1 - diff;
  const nW = diff * 0.25;

  for (let y = 1; y < GRID_H - 1; y += 1) {
    const row = y * GRID_W;
    for (let x = 1; x < GRID_W - 1; x += 1) {
      const idx = row + x;
      if (wall[idx]) {
        scratch[idx] = 0;
        continue;
      }
      const avg =
        field[idx] * selfW +
        (field[idx - 1] + field[idx + 1] + field[idx - GRID_W] + field[idx + GRID_W]) * nW;
      const v = avg * keep;
      scratch[idx] = v > 0.0015 ? v : 0;
    }
  }
  field.set(scratch);
}

/** Advance colony by one fixed simulation step (~1/60 s biological time). */
export function stepColony(state: ColonyState) {
  const { antX, antY, antAngle, antCarry, antFresh, foodPher, homePher, wall, foods } = state;

  const speed = 0.62;
  const sensorDist = 3.8;
  const sensorSpread = 0.56;
  const turnRate = 0.34;

  for (let i = 0; i < ANT_COUNT; i += 1) {
    let x = antX[i];
    let y = antY[i];
    let ang = antAngle[i];
    const carrying = antCarry[i] === 1;

    // 1. Deposit pheromone on current cell (decaying freshness so loops don't self-amplify infinitely)
    const cx = Math.max(1, Math.min(GRID_W - 2, Math.round(x)));
    const cy = Math.max(1, Math.min(GRID_H - 2, Math.round(y)));
    const cIdx = cy * GRID_W + cx;
    if (!wall[cIdx]) {
      const deposit = 0.26 * antFresh[i];
      if (carrying) {
        foodPher[cIdx] = Math.min(1, foodPher[cIdx] + deposit * 1.45);
      } else {
        homePher[cIdx] = Math.min(1, homePher[cIdx] + deposit * 0.72);
      }
    }
    antFresh[i] = Math.max(0.14, antFresh[i] * 0.9935);

    // 2. Three-antenna pheromone sensing (left, ahead, right)
    const targetField = carrying ? homePher : foodPher;
    const sL = sampleField(targetField, wall, x + Math.cos(ang - sensorSpread) * sensorDist, y + Math.sin(ang - sensorSpread) * sensorDist);
    const sC = sampleField(targetField, wall, x + Math.cos(ang) * sensorDist, y + Math.sin(ang) * sensorDist);
    const sR = sampleField(targetField, wall, x + Math.cos(ang + sensorSpread) * sensorDist, y + Math.sin(ang + sensorSpread) * sensorDist);

    // Homing beacon pull when carrying food (subtle path-integration vector like real Cataglyphis/Lasius ants)
    if (carrying) {
      const toNest = Math.atan2(state.nestY - y, state.nestX - x);
      const diff = Math.atan2(Math.sin(toNest - ang), Math.cos(toNest - ang));
      ang += diff * 0.085;
    } else {
      // Short-range food scent pull within ~8 grid units
      for (let f = 0; f < foods.length; f += 1) {
        const pile = foods[f];
        if (pile.amount <= 0) continue;
        const d = Math.hypot(pile.gx - x, pile.gy - y);
        if (d < 9.5) {
          const toFood = Math.atan2(pile.gy - y, pile.gx - x);
          const diff = Math.atan2(Math.sin(toFood - ang), Math.cos(toFood - ang));
          ang += diff * 0.22;
          break;
        }
      }
    }

    if (sC > sL && sC > sR && sC > 0.01) {
      ang += (nextRand(state) - 0.5) * 0.14;
    } else if (sL > sR && sL > 0.01) {
      ang -= turnRate;
    } else if (sR > sL && sR > 0.01) {
      ang += turnRate;
    } else {
      ang += (nextRand(state) - 0.5) * 0.44;
    }

    // 3. Proposed step & obstacle reflection
    let nx = x + Math.cos(ang) * speed;
    let ny = y + Math.sin(ang) * speed;
    const gnx = Math.round(nx);
    const gny = Math.round(ny);
    const blocked = !insideDome(gnx, gny) || wall[gny * GRID_W + gnx] === 1;

    if (blocked) {
      // Try left or right steer before reversing so ants skim smoothly along rocks
      const leftA = ang - 1.15;
      const rightA = ang + 1.15;
      const lx = Math.round(x + Math.cos(leftA) * speed);
      const ly = Math.round(y + Math.sin(leftA) * speed);
      const rx = Math.round(x + Math.cos(rightA) * speed);
      const ry = Math.round(y + Math.sin(rightA) * speed);
      const leftOpen = insideDome(lx, ly) && !wall[ly * GRID_W + lx];
      const rightOpen = insideDome(rx, ry) && !wall[ry * GRID_W + rx];

      if (leftOpen && (!rightOpen || nextRand(state) < 0.5)) {
        ang = leftA;
        nx = x + Math.cos(ang) * speed;
        ny = y + Math.sin(ang) * speed;
      } else if (rightOpen) {
        ang = rightA;
        nx = x + Math.cos(ang) * speed;
        ny = y + Math.sin(ang) * speed;
      } else {
        ang += Math.PI + (nextRand(state) - 0.5) * 0.9;
        nx = x;
        ny = y;
      }
    }

    x = nx;
    y = ny;

    // 4. Food pickup & nest delivery
    if (!carrying) {
      for (let f = 0; f < foods.length; f += 1) {
        const pile = foods[f];
        if (pile.amount <= 0) continue;
        if (Math.hypot(pile.gx - x, pile.gy - y) < 4.2) {
          pile.amount -= 1;
          antCarry[i] = 1;
          antFresh[i] = 1;
          ang += Math.PI; // U-turn straight onto return scent
          break;
        }
      }
    } else if (Math.hypot(state.nestX - x, state.nestY - y) < 5.5) {
      antCarry[i] = 0;
      antFresh[i] = 1;
      state.delivered += 1;
      ang += Math.PI;
    }

    antX[i] = x;
    antY[i] = y;
    antAngle[i] = ang;
  }

  // Keep at least one sustainable sugar supply if all piles are fully harvested
  const remaining = foods.reduce((acc, p) => acc + p.amount, 0);
  if (remaining === 0 && foods.length > 0) {
    foods[0].amount = foods[0].maxAmount;
  }

  // 5. Evaporate and gently diffuse pheromone trails
  diffuseAndDecay(foodPher, state.scratch, wall, state.evap);
  diffuseAndDecay(homePher, state.scratch, wall, state.evap * 1.15);
}

/** Fraction of ants currently hauling food back to the nest (0..1). */
export function carryingCount(state: ColonyState): number {
  let c = 0;
  for (let i = 0; i < ANT_COUNT; i += 1) {
    if (state.antCarry[i]) c += 1;
  }
  return c;
}
