import { describe, expect, it } from 'vitest';
import settings from '../../../../fixtures/site-settings.json';
import { SPRING } from '../../tokens';
import { lambertLeafLighting, stepSpring } from './spring';
import {
  LEAF_H,
  LEAF_W,
  PASSPORT_STAMPS,
  buildGuillochePath,
  layoutLeafStamps,
  mapStampInk,
  rotatedStampBounds,
  stampImperfection,
  uvFibresForPage,
} from './stamps';

describe('passport stamps & layout', () => {
  it('loads all 60 stamps from site-settings fixture with photos', () => {
    expect(PASSPORT_STAMPS).toHaveLength(60);
    const source = settings.find((row) => row.key === 'board.passport')?.value as ReadonlyArray<{
      id: string; page: number; note: unknown; assetUrl?: string;
    }>;
    const fields = ({ id, page, note, assetUrl }: typeof source[number]) => ({ id, page, note, assetUrl });
    expect(PASSPORT_STAMPS.map(fields)).toEqual(source.map(fields));
    expect(new Set(PASSPORT_STAMPS.map((stamp) => stamp.id)).size).toBe(60);
    for (const stamp of PASSPORT_STAMPS) {
      expect(stamp.code.length).toBeGreaterThanOrEqual(2);
      expect(stamp.page).toBeGreaterThanOrEqual(1);
      expect(stamp.page).toBeLessThanOrEqual(15);
      expect(['navy', 'blue', 'lime']).toContain(stamp.ink);
      expect(['round', 'rect', 'oval', 'shield']).toContain(stamp.shape);
    }
  });

  it('maps legacy stamp inks deterministically onto navy, blue, and lime', () => {
    expect(mapStampInk('violet')).toBe('navy');
    expect(mapStampInk('ink')).toBe('navy');
    expect(mapStampInk('teal')).toBe('blue');
    expect(mapStampInk('rust')).toBe('blue');
    expect(mapStampInk('green')).toBe('lime');
    expect(mapStampInk('ochre')).toBe('lime');
    expect(mapStampInk('unknown')).toBe('navy');
  });

  it('keeps every rotated stamp inside the printable leaf margins across all 15 pages', () => {
    for (let page = 1; page <= 15; page += 1) {
      const side = page % 2 === 1 ? 'left' : 'right';
      const stamps = PASSPORT_STAMPS.filter((s) => s.page === page);
      expect(stamps.length).toBe(4);
      const placed = layoutLeafStamps(stamps, side, LEAF_W, LEAF_H);
      for (const s of placed) {
        const { bw, bh } = rotatedStampBounds(s.shape, s.rot);
        expect(s.cx - bw / 2).toBeGreaterThanOrEqual(4.9);
        expect(s.cx + bw / 2).toBeLessThanOrEqual(LEAF_W - 4.9);
        expect(s.cy - bh / 2).toBeGreaterThanOrEqual(12.4);
        expect(s.cy + bh / 2).toBeLessThanOrEqual(LEAF_H - 13.4);
      }
    }
  });

  it('generates deterministic rubber imperfections and UV security features', () => {
    expect(stampImperfection('stamp-py')).toEqual(stampImperfection('stamp-py'));
    const fibres = uvFibresForPage(1, 18);
    expect(fibres).toHaveLength(18);
    expect(fibres).toEqual(uvFibresForPage(1, 18));
    expect(buildGuillochePath(42, 60, 24, 12, 2, 32)).toMatch(/^M.* Z$/);
  });

  it('settles damped spring cleanly and preserves continuity on interruption', () => {
    let state = { value: 0, velocity: 0 };
    // Step halfway
    for (let i = 0; i < 8; i += 1) {
      const next = stepSpring(state, 1, SPRING.fold, 1 / 60);
      state = { value: next.value, velocity: next.velocity };
    }
    expect(state.value).toBeGreaterThan(0.1);
    expect(state.velocity).toBeGreaterThan(0);

    // Interrupt back toward 0 without position jump
    const before = state.value;
    const retargeted = stepSpring(state, 0, SPRING.fold, 1 / 60);
    expect(Math.abs(retargeted.value - before)).toBeLessThan(0.2);

    // Eventually settles cleanly at 0
    let s = { value: retargeted.value, velocity: retargeted.velocity };
    let settled = false;
    for (let i = 0; i < 180; i += 1) {
      const next = stepSpring(s, 0, SPRING.fold, 1 / 60);
      s = { value: next.value, velocity: next.velocity };
      if (next.settled) {
        settled = true;
        break;
      }
    }
    expect(settled).toBe(true);
    expect(s.value).toBe(0);
    expect(s.velocity).toBe(0);
  });

  it('computes physically asymmetric Lambert leaf shading from top-left light', () => {
    const flatRight = lambertLeafLighting(0);
    const upright = lambertLeafLighting(0.5);
    const flatLeft = lambertLeafLighting(1);
    expect(flatRight.frontShade).toBeCloseTo(0, 4);
    expect(upright.castAlpha).toBeGreaterThan(0.2);
    expect(flatLeft.backShade).toBeCloseTo(0, 4);
  });
});
