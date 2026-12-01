import { describe, expect, it } from 'vitest';
import { overlaps } from '../engine/geometry';
import type { ObjectMeta } from '../objects/types';
import { SHEET } from '../tokens';
import { knoll, ObjectPositions, tableBounds } from './layout';
import { createTable } from './services';

const samples: ObjectMeta[] = Array.from({ length: 33 }, (_, i) => ({
  kind: `test-${i}`, size: { w: [74, 16, 148, 23.25][i % 4], h: [105, 16, 105, 23.25][i % 4] },
  scale: 'real', cluster: 'T2', dims: [], name: { es: '', en: '' }, caption: { es: '', en: '' },
  info: { what: { es: '', en: '' }, how: { es: '', en: '' } },
}));

describe('the tabletop', () => {
  it('fits the empty sheet and balances arbitrary true-size objects on four gridded rails', () => {
    expect(tableBounds(knoll([]))).toMatchObject({ x: -45, y: -45 });
    const placed = knoll(samples);
    expect(placed).toEqual(knoll([...samples].reverse()));
    const paper = { x: 0, y: 0, w: SHEET.w, h: SHEET.h };
    const used = new Set();
    placed.forEach(({ rect }, i) => {
      expect(rect.x % 5 === 0 && rect.y % 5 === 0).toBe(true);
      expect(overlaps(paper, rect, 40 - 1e-7)).toBe(false);
      for (const earlier of placed.slice(0, i)) expect(overlaps(earlier.rect, rect, 10 - 1e-7)).toBe(false);
      used.add(rect.x + rect.w < 0 ? 'left' : rect.x > SHEET.w ? 'right' : rect.y < 0 ? 'top' : 'bottom');
    });
    // Around the tall recto: two columns a side, nothing above or below.
    expect([...used].sort()).toEqual(['left', 'right']);
    const lying = { x: 0, y: 0, w: SHEET.h, h: SHEET.w };
    const around = knoll(samples, lying);
    const sides = new Set(around.map(({ rect }) => rect.x + rect.w < 0 ? 'left' : rect.x > lying.w ? 'right' : rect.y < 0 ? 'top' : 'bottom'));
    expect(sides.size).toBe(4);
    around.forEach(({ rect }, i) => {
      expect(overlaps(lying, rect, 40 - 1e-7)).toBe(false);
      for (const earlier of around.slice(0, i)) expect(overlaps(earlier.rect, rect, 10 - 1e-7)).toBe(false);
    });
  });

  it('snaps a dropped object and restores its original pose on a spring', () => {
    const layout = new ObjectPositions(samples);
    const id = samples[0].kind;
    const home = layout.rect(id);
    layout.move(id, { x: 233.7, y: 191.2 });
    layout.drop(id);
    for (let i = 0; i < 120; i++) layout.step(1 / 60);
    expect(layout.rect(id)).toMatchObject({ x: 235, y: 190 });
    layout.tidy();
    expect(layout.moving).toBe(true);
    for (let i = 0; i < 120; i++) layout.step(1 / 60);
    expect(layout.rect(id)).toEqual(home);
  });

  it('preserves an ink mark’s table origin and its chosen local anchor, and dispatches events', () => {
    const table = createTable({
      resolve: () => ({ kind: 'face', id: 'F2', at: { x: 15, y: 17 } }),
      snapshot: () => ({ faces: [], objects: [], view: { x: 0, y: 0, w: 841, h: 1189 } }),
    });
    const seen: string[] = [];
    const off = table.on('splat', ({ splat }) => seen.push(splat.id));
    table.splat({ x: 123, y: 456 }, 'blue', 2);
    expect(table.splats[0]).toMatchObject({ face: 'F2', at: { x: 123, y: 456 } });
    expect(table.splats[0].surface.at).toEqual({ x: 15, y: 17 });
    off();
    table.splat({ x: 124, y: 456 }, 'blue', 2);
    expect(seen).toHaveLength(1);
    table.setLight('uv');
    expect(table.snapshot().light).toBe('uv');
  });
});
