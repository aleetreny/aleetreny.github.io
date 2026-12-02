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

/** Rows above and below the landscape poster: how deep (mm, caption
 *  included) and how long they may be. Shallow, so the tall objects stand in
 *  the columns and the table stays low: the whole-table view is limited by
 *  height, and every mm cut there is zoom. */
const BAND_DEPTH = 130;
const BAND_LENGTH = 1300;
/** How far the poster's side columns reach past its top and bottom edges, in
 *  mm, into the corners the short rows leave free. */
const COLUMN_REACH = 80;
/** Between two columns of objects, in mm: a little tighter than the page's
 *  own clearance, so the open front keeps its framing with every object. */
const COLUMN_GAP = 30;

/** Knoll the objects around the open sheet `paper`, in rails along its edges.
 *  Around the landscape poster: one shallow row above, one below, and
 *  mirrored columns each side for everything else. Around the tall recto:
 *  columns only; a new one opens only when every rail is full, so the table
 *  grows sideways and never in height, which would make the camera pull
 *  back. Columns stand as far apart as the first one stands from the page. */
export function knoll(metas: readonly ObjectMeta[], paper: Rect = PORTRAIT, columns = paper.h > paper.w): Placement[] {
  const column = (far: boolean): Rail => ({ axis: 'y', length: paper.h + (columns ? 0 : 2 * COLUMN_REACH), far, span: 0, mass: 0, items: [] });
  const rails: Rail[] = columns ? [column(false), column(true)] : [
    { axis: 'x', length: BAND_LENGTH, far: false, span: 0, mass: 0, items: [] },
    { axis: 'x', length: BAND_LENGTH, far: true, span: 0, mass: 0, items: [] },
    column(false), column(true),
  ];
  const length = (meta: ObjectMeta, axis: 'x' | 'y') => axis === 'x' ? Math.max(40, meta.size.w) : meta.size.h + caption;
  const fitsBand = (meta: ObjectMeta) => meta.size.h + caption <= BAND_DEPTH;
  // Widest first, so each column holds objects of a similar width and no
  // column is as wide as its one widest object for nothing.
  const sizes = [...metas].sort((a, b) => Math.max(40, b.size.w) - Math.max(40, a.size.w)
    || b.size.w * b.size.h - a.size.w * a.size.h || a.kind.localeCompare(b.kind));
  if (!columns) {
    // Around the poster: the rows take the short objects that fit them, the
    // rest stand in columns that mirror each other. Widest first, each goes
    // to the side with less height so far, and each side fills its columns
    // from the poster outwards, so both sides hold the same columns and the
    // poster stays on the centre line.
    const [top, bottom] = rails.splice(0, 2);
    rails.length = 0;
    rails.push(top, bottom);
    const rest: ObjectMeta[] = [];
    for (const meta of sizes) {
      const step = ceil(length(meta, 'x') + gap);
      const row = fitsBand(meta) ? [top, bottom].filter((r) => r.span + step <= r.length + gap)
        .sort((a, b) => a.span - b.span)[0] : undefined;
      if (!row) { rest.push(meta); continue; }
      row.items.push(meta);
      row.span += step;
    }
    const sides: [ObjectMeta[], ObjectMeta[]] = [[], []];
    const heights = [0, 0];
    for (const meta of rest) {
      const side = heights[0] <= heights[1] ? 0 : 1;
      sides[side].push(meta);
      heights[side] += ceil(length(meta, 'y') + gap);
    }
    sides.forEach((list, side) => {
      let rail: Rail | undefined;
      for (const meta of list) {
        const step = ceil(length(meta, 'y') + gap);
        if (!rail || rail.span + step > rail.length + gap) rails.push(rail = column(side === 1));
        rail.items.push(meta);
        rail.span += step;
      }
    });
  }
  for (const meta of columns ? sizes : []) {
    const room = (rail: Rail) => rail.span + ceil(length(meta, rail.axis) + gap) <= rail.length + gap
      && (rail.axis === 'y' || fitsBand(meta));
    const score = (rail: Rail) => (rail.span + ceil(length(meta, rail.axis) + gap)) / rail.length + rail.mass / 220_000;
    // Fill the open columns before opening a new one; rows take what fits.
    let rail = rails.filter(room).sort((a, b) => score(a) - score(b))[0];
    if (!rail) {
      // Open the next column on the side with fewer, keeping both even. A
      // tie opens on the right, so the last column, the short one, stands
      // outermost on the left and leaves the corner under the index free.
      const left = rails.filter((r) => r.axis === 'y' && !r.far).length;
      const right = rails.filter((r) => r.axis === 'y' && r.far).length;
      rail = column(right <= left);
      rails.push(rail);
    }
    rail.items.push(meta);
    rail.span += ceil(length(meta, rail.axis) + gap);
    rail.mass += meta.size.w * meta.size.h;
  }

  const wide = (rail: Rail) => Math.max(0, ...rail.items.map(({ size }) => Math.max(40, size.w)));
  const offsets = new Map<Rail, number>();
  for (const far of [false, true]) {
    let offset = 0;
    for (const rail of rails.filter((r) => r.axis === 'y' && r.far === far && r.items.length)) {
      offsets.set(rail, offset);
      offset += wide(rail) + COLUMN_GAP;
    }
  }
  return rails.flatMap((rail) => {
    const start = rail.axis === 'x' ? paper.x + (paper.w - rail.length) / 2 : paper.y - (rail.length - paper.h) / 2;
    let along = snap(start + (rail.length - rail.span + gap) / 2);
    const offset = offsets.get(rail) ?? 0;
    return rail.items.map((meta) => {
      const { w, h } = meta.size;
      if (rail.axis === 'x') {
        const x = along;
        along += ceil(Math.max(40, w) + gap);
        const y = rail.far ? ceil(paper.y + paper.h + clear) : floor(paper.y - clear - h - caption);
        return { meta, rect: { x, y, w, h } };
      }
      const y = along;
      along += ceil(h + caption + gap);
      const x = rail.far ? ceil(paper.x + paper.w + clear + offset) : floor(paper.x - clear - offset - Math.max(40, w));
      return { meta, rect: { x, y, w, h } };
    });
  });
}

/** What each object occupies on the table, its caption included. */
export function footprints(layout: readonly Placement[]): Rect[] {
  return layout.map(({ rect }) => ({ ...rect, w: Math.max(40, rect.w), h: rect.h + caption }));
}

export function tableBounds(layout: readonly Placement[], paper: Rect = PORTRAIT): Rect {
  const points = footprints(layout).flatMap(rectQuad);
  if (points.length === 0) points.push({ x: paper.x - 45, y: paper.y - 45 }, { x: paper.x + paper.w + 45, y: paper.y + paper.h + 45 });
  return bounds([...points, { x: paper.x, y: paper.y }, { x: paper.x + paper.w, y: paper.y + paper.h }]);
}

type Position = { placement: Placement; x: Spring; y: Spring };
export class ObjectPositions {
  private readonly entries: Map<string, Position>;
  private readonly layouts: Record<'portrait' | 'landscape', Placement[]>;
  readonly frames: Record<'portrait' | 'landscape', Rect>;
  /** The paper and every object in each knoll: what a framing must keep
   *  clear of the screen's corner clusters, its empty corners aside. */
  readonly contents: Record<'portrait' | 'landscape', Rect[]>;
  layout: Placement[];
  orientation: 'portrait' | 'landscape' = 'portrait';

  /** Two knolls: around the portrait recto and around the landscape poster. */
  constructor(metas: readonly ObjectMeta[], landscape: Rect = PORTRAIT) {
    this.layouts = { portrait: knoll(metas), landscape: knoll(metas, landscape) };
    this.frames = {
      portrait: tableBounds(this.layouts.portrait),
      landscape: tableBounds(this.layouts.landscape, landscape),
    };
    this.contents = {
      portrait: [PORTRAIT, ...footprints(this.layouts.portrait)],
      landscape: [landscape, ...footprints(this.layouts.landscape)],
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
