// The vocabulary of the night crew: what a mark is, and what it is drawn on.

import type { Bi } from '../i18n';
import type { DoodleName } from './doodles';

export type At = readonly [number, number];
export type Tone = 'lime' | 'ultra' | 'hot';
/** Several people wrote on this sheet, with several tools:
 *  stencil the night crew's engineering marks, mono capitals as on the
 *          original board's night shift (IBM Plex Mono),
 *  sign    the crew's signature and big lettering, as on the original board
 *          (Bricolage Grotesque, extra bold),
 *  hand    a quick pen correction (Caveat),
 *  scrawl  a fat, scruffy marker (Covered By Your Grace),
 *  spray   a sprayed throw-up (Rubik Spray Paint),
 *  tag     a wildstyle signature (Sedgwick Ave Display). */
export type Hand = 'stencil' | 'sign' | 'hand' | 'scrawl' | 'spray' | 'tag';

/** A printed thing on the page, found at night by what it says rather than
 *  by where it was printed, so a mark follows its subject when the layout
 *  moves and disappears with it when it is removed. */
export type Target = {
  /** CSS selector, scoped to the face (or the poster crop). */
  sel: string;
  /** Only an element whose text contains this. */
  has?: string | Bi;
  /** Narrow the box to the first occurrence of this word inside it. */
  word?: string | Bi;
  /** Among the matches, which one (0 by default). */
  nth?: number;
};

/** A point: millimetres on the paper, or a spot on a target's box (`x`, `y`
 *  as fractions of it, 0.5 by default) moved by `dx`, `dy` millimetres. */
export type Ref = At | { on: Target; x?: number; y?: number; dx?: number; dy?: number };

type Base = {
  id: string;
  /** What the mark refers to. Every graffiti has a reason to be where it is. */
  why: string;
  rot?: number;
  tone?: Tone;
  /** May overlap a photograph or a printed figure on purpose. */
  soft?: boolean;
};
export type TagPiece = Base & {
  kind: 'tag'; at: Ref; size: number; text: Bi;
  font?: Hand; anchor?: 'start' | 'middle' | 'end'; drip?: boolean;
};
export type DoodlePiece = Base & { kind: 'doodle'; at: Ref; w: number; doodle: DoodleName };
export type ArrowPiece = Base & { kind: 'arrow'; from: Ref; to: Ref; bend?: number; dash?: boolean; head?: boolean };
export type RingPiece = Base & { kind: 'ring'; at: Ref; rx: number; ry: number };
/** A ring drawn round a printed thing, sized to it. */
export type LoopPiece = Base & { kind: 'loop'; around: Target; pad?: number };
/** A hand-drawn neon box round a printed thing. */
export type BoxPiece = Base & { kind: 'box'; around: Target; pad?: number };
/** Survey corners round a printed thing, as the crew marks a bay. */
export type BracketPiece = Base & { kind: 'brackets'; around: Target; pad?: number };
/** A word crossed out: one line, two, or scribbled over (still legible). */
export type StrikePiece = Base & { kind: 'strike'; on: Target; style?: 'line' | 'double' | 'scribble' };
/** A word underlined, straight or wavy. */
export type UnderPiece = Base & { kind: 'under'; on: Target; wave?: boolean; twice?: boolean };
/** Paint running down from the foot of a printed thing. */
export type DripPiece = Base & { kind: 'drips'; on: Target; count: number; len: number };
/** A doodle drawn onto a photograph at each spot, measured against the
 *  visible window: `x`, `y` fractions of it, `s` of its short side. */
export type GagPiece = Base & {
  kind: 'gag'; on: Target; doodle: DoodleName;
  spots: readonly { x: number; y: number; s: number; rot?: number }[];
};
/** A dimension line between two points, with what it measures written on it. */
export type DimPiece = Base & { kind: 'dim'; from: Ref; to: Ref; text: Bi; off?: number };
/** A dashed route through several points. */
export type RoutePiece = Base & { kind: 'route'; through: readonly Ref[]; straight?: boolean };

export type Piece =
  | TagPiece | DoodlePiece | ArrowPiece | RingPiece | LoopPiece | BoxPiece | BracketPiece
  | StrikePiece | UnderPiece | DripPiece | GagPiece | DimPiece | RoutePiece;

export type TargetKey = string;
export const keyOf = (target: Target): TargetKey => JSON.stringify(target);

const isAt = (ref: Ref): ref is At => Array.isArray(ref);

/** Every target a piece needs measured before it can be drawn. */
export function targetsOf(piece: Piece): Target[] {
  const refs = (list: readonly Ref[]) => list.flatMap((ref) => isAt(ref) ? [] : [ref.on]);
  switch (piece.kind) {
    case 'tag': case 'doodle': case 'ring': return refs([piece.at]);
    case 'arrow': case 'dim': return refs([piece.from, piece.to]);
    case 'route': return refs(piece.through);
    case 'loop': case 'box': case 'brackets': return [piece.around];
    case 'strike': case 'under': case 'drips': case 'gag': return [piece.on];
  }
}

/** The fixed points of a piece (those not on a target). */
export function fixedPoints(piece: Piece): At[] {
  const pick = (list: readonly Ref[]) => list.filter(isAt);
  switch (piece.kind) {
    case 'tag': case 'doodle': case 'ring': return pick([piece.at]);
    case 'arrow': case 'dim': return pick([piece.from, piece.to]);
    case 'route': return pick(piece.through);
    default: return [];
  }
}

export type MBox = { x: number; y: number; w: number; h: number; turn?: { deg: number; cx: number; cy: number } };

/** A point, once its target has been measured; null if it was not found. */
export function resolve(ref: Ref, boxes: ReadonlyMap<TargetKey, MBox>): At | null {
  if (isAt(ref)) return ref;
  const box = boxes.get(keyOf(ref.on));
  if (!box) return null;
  return onBox(box, ref.x ?? 0.5, ref.y ?? 0.5, ref.dx ?? 0, ref.dy ?? 0);
}

/** A spot on a measured box, turned with it if the box is tilted. */
export function onBox(box: MBox, fx: number, fy: number, dx = 0, dy = 0): At {
  const x = box.x + box.w * fx + dx;
  const y = box.y + box.h * fy + dy;
  if (!box.turn) return [x, y];
  const a = (box.turn.deg * Math.PI) / 180;
  const ox = x - box.turn.cx;
  const oy = y - box.turn.cy;
  return [box.turn.cx + ox * Math.cos(a) - oy * Math.sin(a), box.turn.cy + ox * Math.sin(a) + oy * Math.cos(a)];
}
