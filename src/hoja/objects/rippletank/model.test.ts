import { describe, expect, it } from 'vitest';
import {
  DIPPER_MID_X,
  GRID_H,
  GRID_W,
  SLIT_ROW,
  createRippleGrid,
  dropSplash,
  isSlitBarrier,
  stepRippleGrid,
  waveEnergy,
} from './model';

describe('2D ripple tank wave PDE solver', () => {
  it('stays bounded and finite over 1,500 continuous steps with zero blowup', () => {
    const grid = createRippleGrid();
    for (let i = 0; i < 1500; i++) {
      stepRippleGrid(grid, 'two', 0.34);
    }
    const rms = waveEnergy(grid);
    expect(Number.isFinite(rms)).toBe(true);
    expect(rms).toBeGreaterThan(0.05);
    expect(rms).toBeLessThan(1.5);
  });

  it('diffracts plane waves cleanly through the double-slit barrier', () => {
    const grid = createRippleGrid();
    for (let i = 0; i < 180; i++) {
      stepRippleGrid(grid, 'slit', 0.36);
    }
    // Barrier cells remain strictly zero
    expect(isSlitBarrier(10, SLIT_ROW)).toBe(true);
    expect(grid.curr[SLIT_ROW * GRID_W + 10]).toBe(0);

    // Waves propagate past the barrier into the lower half of the basin
    let lowerEnergy = 0;
    for (let y = SLIT_ROW + 8; y < GRID_H - 8; y++) {
      for (let x = 12; x < GRID_W - 12; x++) {
        lowerEnergy += Math.abs(grid.curr[y * GRID_W + x]);
      }
    }
    expect(lowerEnergy).toBeGreaterThan(20);
  });

  it('propagates a localized splash symmetrically outward', () => {
    const grid = createRippleGrid();
    dropSplash(grid, DIPPER_MID_X, 30, 1.5, 2.2);
    for (let i = 0; i < 18; i++) stepRippleGrid(grid, 'one', 0);
    const left = grid.curr[30 * GRID_W + (DIPPER_MID_X - 8)];
    const right = grid.curr[30 * GRID_W + (DIPPER_MID_X + 8)];
    expect(left).toBeCloseTo(right, 4);
  });
});
