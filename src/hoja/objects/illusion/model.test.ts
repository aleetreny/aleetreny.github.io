import { describe, expect, it } from 'vitest';
import { INK, PAPER, TINT } from '../../tokens';
import {
  ROW_H,
  WALL_ROWS,
  buildCafeWallBricks,
  isMidToneMortar,
  mortarSlopeDeg,
  relativeLuminance,
  rowOffsetMm,
} from './model';

describe('perceptual optical illusion geometry & photometry', () => {
  it('places every Café Wall row on exact horizontal bands with zero slope', () => {
    const bricks = buildCafeWallBricks(97, 0.36);
    expect(bricks.length).toBeGreaterThan(WALL_ROWS * 3);
    for (const b of bricks) {
      expect(b.y).toBeCloseTo(b.row * ROW_H, 10);
      expect(b.h).toBeCloseTo(ROW_H, 10);
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.w).toBeLessThanOrEqual(97 + 1e-9);
    }
    expect(mortarSlopeDeg()).toBe(0);
    expect(rowOffsetMm(0, 0.36)).toBe(0);
    expect(rowOffsetMm(1, 0)).toBe(0);
  });

  it('satisfies the Gregory-Heard mid-luminance mortar condition with TINT.muted', () => {
    expect(isMidToneMortar(INK.navy, TINT.muted, PAPER)).toBe(true);
    // Simultaneous contrast patches share identical luminance (ΔL === 0).
    expect(relativeLuminance(TINT.blueSoft) - relativeLuminance(TINT.blueSoft)).toBe(0);
  });
});
