import { bounds, overlaps, rectQuad } from '../engine/geometry';
import { Spring } from '../engine/spring';
import type { ObjectMeta } from '../objects/types';
import { SHEET, SPRING, TABLE_GRID } from '../tokens';
import type { Rect, Vec2 } from './types';

const { step, gap } = TABLE_GRID;
const clear = 40;
const caption = 17;
const ceil = (n: number) => Math.ceil(n / step) * step;
const floor = (n: number) => Math.floor(n / step) * step;
const snap = (n: number) => Math.round(n / step) * step;

export type Placement = { meta: ObjectMeta; rect: Rect };
type Rail = { axis: 'x' | 'y'; length: number; far: boolean; span: number; mass: number; items: ObjectMeta[] };

export function knoll(metas: readonly ObjectMeta[]): Placement[] {
  const rails: Rail[] = [
    { axis: 'x', length: SHEET.w, far: false, span: 0, mass: 0, items: [] },
    { axis: 'x', length: SHEET.w, far: true, span: 0, mass: 0, items: [] },
    { axis: 'y', length: SHEET.h, far: false, span: 0, mass: 0, items: [] },
    { axis: 'y', length: SHEET.h, far: true, span: 0, mass: 0, items: [] },
  ];
  const sizes = [...metas].sort((a, b) => b.size.w * b.size.h - a.size.w * a.size.h || a.kind.localeCompare(b.kind));
  for (const meta of sizes) {
    const length = (axis: 'x' | 'y') => axis === 'x' ? Math.max(40, meta.size.w) : meta.size.h + caption;
    const score = (rail: Rail) => (rail.span + ceil(length(rail.axis) + gap)) / rail.length + rail.mass / 220_000;
    const rail = [...rails].sort((a, b) => score(a) - score(b))[0];
    rail.items.push(meta);
    rail.span += ceil(length(rail.axis) + gap);
    rail.mass += meta.size.w * meta.size.h;
  }

  const [top, bottom, left, right] = rails;
  const edgeBleed = Math.max(0, (Math.max(left.span, right.span) - SHEET.h) / 2);
  return [top, bottom, left, right].flatMap((rail) => {
    let along = snap((rail.length - rail.span + gap) / 2);
    return rail.items.map((meta) => {
      const { w, h } = meta.size;
      if (rail.axis === 'x') {
        const x = along;
        along += ceil(Math.max(40, w) + gap);
        const y = rail.far ? ceil(SHEET.h + clear + edgeBleed) : floor(-clear - edgeBleed - h - caption);
        return { meta, rect: { x, y, w, h } };
      }
      const y = along;
      along += ceil(h + caption + gap);
      const x = rail.far ? ceil(SHEET.w + clear) : floor(-clear - Math.max(40, w));
      return { meta, rect: { x, y, w, h } };
    });
  });
}

export function tableBounds(layout: readonly Placement[]): Rect {
  const points = layout.flatMap(({ rect }) => rectQuad({ ...rect, w: Math.max(40, rect.w), h: rect.h + caption }));
  if (points.length === 0) points.push({ x: -45, y: -45 }, { x: SHEET.w + 45, y: SHEET.h + 45 });
  return bounds([...points, { x: 0, y: 0 }, { x: SHEET.w, y: SHEET.h }]);
}

type Position = { placement: Placement; x: Spring; y: Spring };
export class ObjectPositions {
  private readonly entries: Map<string, Position>;
  readonly layout: Placement[];

  constructor(metas: readonly ObjectMeta[]) {
    this.layout = knoll(metas);
    this.entries = new Map(this.layout.map((placement) => [
      placement.meta.kind,
      { placement, x: new Spring(placement.rect.x, SPRING.settle), y: new Spring(placement.rect.y, SPRING.settle) },
    ]));
  }

  rect(kind: string): Rect | undefined {
    const state = this.entries.get(kind);
    return state && { ...state.placement.rect, x: state.x.value, y: state.y.value };
  }

  get moving() {
    return [...this.entries.values()].some(({ x, y }) => x.moving || y.moving);
  }

  step(dt: number) {
    const moved = new Set<string>();
    for (const [kind, { x, y }] of this.entries) {
      if (!x.moving && !y.moving) continue;
      x.step(dt, 0.005);
      y.step(dt, 0.005);
      moved.add(kind);
    }
    return moved;
  }

  move(kind: string, at: Vec2) {
    const entry = this.entries.get(kind);
    if (!entry) return;
    entry.x.target = at.x;
    entry.y.target = at.y;
  }

  drop(kind: string) {
    const entry = this.entries.get(kind);
    if (!entry) return;
    const { w, h } = entry.placement.rect;
    const x = snap(entry.x.target);
    const y = snap(entry.y.target);
    const others = [...this.entries].filter(([otherKind]) => otherKind !== kind).map(([, other]) => ({
      ...other.placement.rect, x: other.x.target, y: other.y.target,
    }));
    const free = (dx: number, dy: number) => !others.some((r) => overlaps(r, { x: x + dx, y: y + dy, w, h }, gap - 1e-7));
    let best: Vec2 | undefined;
    let distance = Infinity;
    // Check a local grid square around the released object. The closest free
    // point wins, with a deterministic tie break. If crowded, use its rail.
    for (let dy = -60; dy <= 60; dy += step) {
      for (let dx = -60; dx <= 60; dx += step) {
        const squared = dx * dx + dy * dy;
        if (squared >= distance || !free(dx, dy)) continue;
        best = { x: x + dx, y: y + dy };
        distance = squared;
      }
    }
    this.move(kind, best ?? entry.placement.rect);
  }

  tidy(immediate = false) {
    for (const { placement: { rect }, x, y } of this.entries.values()) {
      if (immediate) {
        x.set(rect.x);
        y.set(rect.y);
      } else {
        x.target = rect.x;
        y.target = rect.y;
      }
    }
  }
}
