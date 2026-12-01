// Explicit 2D damped wave-equation solver with absorbing sponge boundaries,
// coherent dual-dipper interference, double-slit diffraction barrier, and interactive drops.

export const GRID_W = 120;
export const GRID_H = 70;
export const SLIT_ROW = 25;
export const DIPPER_ROW = 15;
export const DIPPER_LEFT_X = 45;
export const DIPPER_RIGHT_X = 75;
export const DIPPER_MID_X = 60;

export type TankMode = 'two' | 'slit' | 'one';

export type RippleGrid = {
  w: number;
  h: number;
  prev: Float32Array;
  curr: Float32Array;
  next: Float32Array;
  damp: Float32Array;
  phase: number;
};

/** Precompute smooth absorbing sponge layer along all four glass walls (7-cell border). */
function buildDampMask(w: number, h: number): Float32Array {
  const mask = new Float32Array(w * h);
  const margin = 7;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dist = Math.min(x, y, w - 1 - x, h - 1 - y);
      if (dist >= margin) {
        mask[y * w + x] = 0.996;
      } else {
        const u = (margin - dist) / margin; // 0 inside -> 1 at wall
        mask[y * w + x] = 0.996 - 0.14 * u * u;
      }
    }
  }
  return mask;
}

export function createRippleGrid(): RippleGrid {
  const n = GRID_W * GRID_H;
  return {
    w: GRID_W,
    h: GRID_H,
    prev: new Float32Array(n),
    curr: new Float32Array(n),
    next: new Float32Array(n),
    damp: buildDampMask(GRID_W, GRID_H),
    phase: 0,
  };
}

export function clearRippleGrid(grid: RippleGrid): void {
  grid.prev.fill(0);
  grid.curr.fill(0);
  grid.next.fill(0);
  grid.phase = 0;
}

/** True if grid cell (x, y) is solid brass barrier in double-slit mode. */
export function isSlitBarrier(x: number, y: number): boolean {
  if (y < SLIT_ROW || y > SLIT_ROW + 1) return false;
  // Two symmetric narrow slits centred at x=49 and x=71 (width 6 cells each)
  const inLeftSlit = x >= 46 && x <= 51;
  const inRightSlit = x >= 68 && x <= 73;
  return !inLeftSlit && !inRightSlit;
}

/** Inject a smooth Gaussian water droplet disturbance at grid coordinates (gx, gy). */
export function dropSplash(grid: RippleGrid, gx: number, gy: number, strength = 1.65, radius = 2.6): void {
  const rCeil = Math.ceil(radius * 2);
  const inv2 = 1 / (2 * radius * radius);
  for (let dy = -rCeil; dy <= rCeil; dy++) {
    const y = Math.round(gy) + dy;
    if (y <= 1 || y >= grid.h - 2) continue;
    for (let dx = -rCeil; dx <= rCeil; dx++) {
      const x = Math.round(gx) + dx;
      if (x <= 1 || x >= grid.w - 2) continue;
      const d2 = dx * dx + dy * dy;
      const add = strength * Math.exp(-d2 * inv2);
      const idx = y * grid.w + x;
      grid.curr[idx] = Math.max(-2.5, Math.min(2.5, grid.curr[idx] + add));
    }
  }
}

/**
 * Advance the 2D wave PDE by one Courant-stable step (c² = 0.22 <= 0.25).
 * `freq` controls driving angular increment per step (0.18..0.46 rad/step).
 */
export function stepRippleGrid(grid: RippleGrid, mode: TankMode, freq: number): void {
  const { w, h, prev, curr, next, damp } = grid;
  const c2 = 0.22; // strictly Courant-stable (< 0.25 for 2D explicit leapfrog)

  grid.phase = (grid.phase + freq) % (Math.PI * 2000);
  const drive = Math.sin(grid.phase);

  // Apply coherent wave sources before updating interior
  if (mode === 'two') {
    const amp = drive * 1.35;
    for (const sx of [DIPPER_LEFT_X, DIPPER_RIGHT_X]) {
      curr[DIPPER_ROW * w + sx] = amp;
      curr[DIPPER_ROW * w + sx + 1] = amp * 0.7;
      curr[DIPPER_ROW * w + sx - 1] = amp * 0.7;
      curr[(DIPPER_ROW + 1) * w + sx] = amp * 0.7;
      curr[(DIPPER_ROW - 1) * w + sx] = amp * 0.7;
    }
  } else if (mode === 'one') {
    const amp = drive * 1.45;
    curr[DIPPER_ROW * w + DIPPER_MID_X] = amp;
    curr[DIPPER_ROW * w + DIPPER_MID_X + 1] = amp * 0.75;
    curr[DIPPER_ROW * w + DIPPER_MID_X - 1] = amp * 0.75;
    curr[(DIPPER_ROW + 1) * w + DIPPER_MID_X] = amp * 0.75;
    curr[(DIPPER_ROW - 1) * w + DIPPER_MID_X] = amp * 0.75;
  } else {
    // Plane wave bar driving incident wavefronts toward the double-slit baffle
    const amp = drive * 1.15;
    for (let x = 8; x < w - 8; x++) {
      curr[8 * w + x] = amp;
    }
  }

  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const idx = row + x;
      if (mode === 'slit' && isSlitBarrier(x, y)) {
        next[idx] = 0;
        continue;
      }
      const lap = curr[idx - 1] + curr[idx + 1] + curr[idx - w] + curr[idx + w] - 4 * curr[idx];
      let val = (2 * curr[idx] - prev[idx] + c2 * lap) * damp[idx];
      if (val > 2.5) val = 2.5;
      else if (val < -2.5) val = -2.5;
      next[idx] = val;
    }
  }

  // Zero perimeter walls cleanly
  for (let x = 0; x < w; x++) {
    next[x] = 0;
    next[(h - 1) * w + x] = 0;
  }
  for (let y = 0; y < h; y++) {
    next[y * w] = 0;
    next[y * w + (w - 1)] = 0;
  }

  // Rotate buffers in place (zero GC allocations)
  grid.prev = curr;
  grid.curr = next;
  grid.next = prev;
}

/** Compute RMS wave energy across the tank (for stability & verification tests). */
export function waveEnergy(grid: RippleGrid): number {
  let sum = 0;
  for (let i = 0; i < grid.curr.length; i++) {
    sum += grid.curr[i] * grid.curr[i];
  }
  return Math.sqrt(sum / grid.curr.length);
}
