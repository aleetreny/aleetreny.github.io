import { describe, expect, it } from 'vitest';
import {
  MAX_SPREAD,
  PAGE_COUNT,
  edgeThicknessMm,
  lambertTurnLight,
  pageSpec,
  spreadPages,
} from './pages';

describe('cloth-bound book pagination & kinematics', () => {
  it('starts on endpaper + title leaf and ends on colophon + back endpaper', () => {
    expect(spreadPages(0)).toEqual([0, 1]);
    expect(pageSpec(0).kind).toBe('front-endpaper');
    expect(pageSpec(1).kind).toBe('title');

    expect(spreadPages(MAX_SPREAD)).toEqual([PAGE_COUNT, PAGE_COUNT + 1]);
    expect(pageSpec(PAGE_COUNT).kind).toBe('colophon');
    expect(pageSpec(PAGE_COUNT + 1).kind).toBe('back-endpaper');
  });

  it('keeps every interior leaf blank (no copyrighted text)', () => {
    for (let folio = 2; folio < PAGE_COUNT; folio += 1) {
      const spec = pageSpec(folio);
      expect(spec.kind).toBe('blank');
      expect(spec.hasFleuron).toBe(folio === 42);
    }
  });

  it('conserves total fore-edge paper thickness across spreads', () => {
    const start = edgeThicknessMm(0);
    const mid = edgeThicknessMm(MAX_SPREAD / 2);
    const end = edgeThicknessMm(MAX_SPREAD);
    expect(start.left + start.right).toBeCloseTo(3.2, 2);
    expect(mid.left + mid.right).toBeCloseTo(3.2, 2);
    expect(end.left + end.right).toBeCloseTo(3.2, 2);
    expect(start.right).toBeGreaterThan(start.left);
    expect(end.left).toBeGreaterThan(end.right);
  });

  it('computes peak shadow at mid-turn and zero shadow when flat', () => {
    expect(lambertTurnLight(0).castAlpha).toBeCloseTo(0, 5);
    expect(lambertTurnLight(0.5).castAlpha).toBeGreaterThan(0.18);
    expect(lambertTurnLight(1).castAlpha).toBeCloseTo(0, 5);
  });
});
