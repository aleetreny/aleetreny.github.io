import { describe, expect, it } from 'vitest';
import { COMPANIONS } from '../shell/companions';
import { OBJECTS, objectByKind } from './registry';

describe('object exhibit cards', () => {
  it('covers all 67 tabletop objects', () => {
    expect(OBJECTS).toHaveLength(67);
  });

  it.each(OBJECTS.map(({ meta }) => [meta.kind, meta.info] as const))('%s has concise bilingual copy', (_kind, info) => {
    for (const lang of ['es', 'en'] as const) {
      expect(info.what[lang].trim().length).toBeGreaterThan(0);
      expect(info.what[lang].length).toBeLessThanOrEqual(190);
      expect(info.how[lang].trim().length).toBeGreaterThan(0);
      expect(info.how[lang].length).toBeLessThanOrEqual(130);
    }
  });

  it('gives every object at least one technical dimension line', () => {
    for (const { meta } of OBJECTS) {
      expect(meta.dims.length, meta.kind).toBeGreaterThan(0);
    }
  });

  it('pairs valid, distinct, footprint-matched companions for every companion page', () => {
    expect(COMPANIONS.B1).toBeUndefined();
    expect(COMPANIONS.A2).toBeUndefined();
    const seen = new Set<string>();
    const entries = Object.entries(COMPANIONS);
    expect(entries).toHaveLength(14);
    for (const [face, pair] of entries) {
      expect(pair, face).toBeDefined();
      const [leftKind, rightKind] = pair!;
      const left = objectByKind(leftKind);
      const right = objectByKind(rightKind);
      expect(left, `${face} left ${leftKind}`).toBeDefined();
      expect(right, `${face} right ${rightKind}`).toBeDefined();
      expect(seen.has(leftKind), `duplicate companion ${leftKind}`).toBe(false);
      expect(seen.has(rightKind), `duplicate companion ${rightKind}`).toBe(false);
      seen.add(leftKind);
      seen.add(rightKind);
      expect(Math.abs(left!.meta.size.w - right!.meta.size.w), `${face} width delta`).toBeLessThanOrEqual(10);
      expect(Math.abs(left!.meta.size.h - right!.meta.size.h), `${face} height delta`).toBeLessThanOrEqual(10);
    }
  });
});
