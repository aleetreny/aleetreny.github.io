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

export const PORTRAIT: Rect = { x: 0, y: 0, w: SHEET.w, h: SHEET.h };

/** Knoll the objects around the open sheet `paper`. Around the landscape
 *  poster they sit on four rails, one per side. Around the tall recto they sit
 *  in columns only, two on each side, so the whole set stays in view beside
 *  the page instead of running off above and below it. */
export function knoll(metas: readonly ObjectMeta[], paper: Rect = PORTRAIT, columns = paper.h > paper.w): Placement[] {
  const rails: Rail[] = columns ? [
    { axis: 'y', length: paper.h, far: false, span: 0, mass: 0, items: [] },
    { axis: 'y', length: paper.h, far: true, span: 0, mass: 0, items: [] },
    { axis: 'y', length: paper.h, far: false, span: 0, mass: 0, items: [] },
    { axis: 'y', length: paper.h, far: true, span: 0, mass: 0, items: [] },
  ] : [
    { axis: 'x', length: paper.w, far: false, span: 0, mass: 0, items: [] },
    { axis: 'x', length: paper.w, far: true, span: 0, mass: 0, items: [] },
    { axis: 'y', length: paper.h, far: false, span: 0, mass: 0, items: [] },
    { axis: 'y', length: paper.h, far: true, span: 0, mass: 0, items: [] },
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

  const wide = (rail: Rail) => Math.max(0, ...rail.items.map(({ size }) => Math.max(40, size.w)));
  const [first, second, third, fourth] = rails;
  // Columns: the inner pair hugs the page, the outer pair stands beyond it.
  const inner = columns ? { near: first, far: second } : undefined;
  const sides = columns ? [first, second, third, fourth] : [third, fourth];
  const edgeBleed = Math.max(0, (Math.max(...sides.map(({ span }) => span)) - paper.h) / 2);
  return rails.flatMap((rail) => {
    let along = snap((rail.axis === 'x' ? paper.x : paper.y) + (rail.length - rail.span + gap) / 2);
    // A row only needs to stand clear of the columns when it is long enough
    // to reach past the page corners; otherwise it sits as close as they do.
    const reach = rail.axis === 'x' && (rail.span - gap - rail.length) / 2 > clear - gap;
    const bleed = reach ? edgeBleed : 0;
    const outer = Boolean(inner) && rail !== inner!.near && rail !== inner!.far;
    // The outer column stands as far from the inner one as the inner one
    // stands from the page, so both sides read as two even columns.
    const offset = outer ? wide(rail.far ? inner!.far : inner!.near) + clear : 0;
    return rail.items.map((meta) => {
      const { w, h } = meta.size;
      if (rail.axis === 'x') {
        const x = along;
        along += ceil(Math.max(40, w) + gap);
        const y = rail.far ? ceil(paper.y + paper.h + clear + bleed) : floor(paper.y - clear - bleed - h - caption);
        return { meta, rect: { x, y, w, h } };
      }
      const y = along;
      along += ceil(h + caption + gap);
      const x = rail.far ? ceil(paper.x + paper.w + clear + offset) : floor(paper.x - clear - offset - Math.max(40, w));
      return { meta, rect: { x, y, w, h } };
    });
  });
}

export function tableBounds(layout: readonly Placement[], paper: Rect = PORTRAIT): Rect {
  const points = layout.flatMap(({ rect }) => rectQuad({ ...rect, w: Math.max(40, rect.w), h: rect.h + caption }));
  if (points.length === 0) points.push({ x: paper.x - 45, y: paper.y - 45 }, { x: paper.x + paper.w + 45, y: paper.y + paper.h + 45 });
  return bounds([...points, { x: paper.x, y: paper.y }, { x: paper.x + paper.w, y: paper.y + paper.h }]);
}

type Position = { placement: Placement; x: Spring; y: Spring };
export class ObjectPositions {
  private readonly entries: Map<string, Position>;
  private readonly layouts: Record<'portrait' | 'landscape', Placement[]>;
  readonly frames: Record<'portrait' | 'landscape', Rect>;
  layout: Placement[];
  orientation: 'portrait' | 'landscape' = 'portrait';

  /** Two knolls: around the portrait recto and around the landscape poster. */
  constructor(metas: readonly ObjectMeta[], landscape: Rect = PORTRAIT) {
    this.layouts = { portrait: knoll(metas), landscape: knoll(metas, landscape) };
    this.frames = {
      portrait: tableBounds(this.layouts.portrait),
      landscape: tableBounds(this.layouts.landscape, landscape),
    };
    this.layout = this.layouts.portrait;
    this.entries = new Map(this.layout.map((placement) => [
      placement.meta.kind,
      { placement, x: new Spring(placement.rect.x, SPRING.settle), y: new Spring(placement.rect.y, SPRING.settle) },
    ]));
  }

  /** Make room for the sheet: the objects slide to the knoll that frames it. */
  orient(orientation: 'portrait' | 'landscape', immediate = false) {
    if (orientation === this.orientation) return false;
    this.orientation = orientation;
    this.layout = this.layouts[orientation];
    for (const placement of this.layout) {
      const entry = this.entries.get(placement.meta.kind)!;
      entry.placement = placement;
    }
    this.tidy(immediate);
    return true;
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
