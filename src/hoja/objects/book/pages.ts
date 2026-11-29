// Pure pagination, bookbinder geometry, session ribbon storage, and spring
// kinematics for the 102 × 148 mm cloth-bound book.

import { clamp } from '../../../lib/world/rng';
import { LIGHT } from '../../tokens';

export const BOOK_W = 102;
export const BOOK_H = 148;
/** Text-block leaf inside 3 mm bookbinder board squares (head, foot, fore-edge). */
export const LEAF_W = 96;
export const LEAF_H = 142;
/** Total numbered pages (title on 1, blank leaves 2..47, colophon on 48). */
export const PAGE_COUNT = 48;
/** Spread indices: 0 = [endpaper, p.1], 1 = [p.2, p.3], ..., 24 = [p.48, endpaper]. */
export const MAX_SPREAD = PAGE_COUNT / 2; // 24

export type PageKind = 'front-endpaper' | 'title' | 'blank' | 'colophon' | 'back-endpaper';

export type BookPageSpec = {
  /** 0 = inside front cover, 1..48 = numbered leaves, 49 = inside back cover. */
  folio: number;
  kind: PageKind;
  /** Quiet typographic fleuron on folio 42 (still a blank leaf). */
  hasFleuron: boolean;
};

/** Left and right page numbers for any spread index (0..MAX_SPREAD). */
export function spreadPages(spread: number): [number, number] {
  const s = clamp(Math.round(spread), 0, MAX_SPREAD);
  return [s * 2, s * 2 + 1];
}

/** Classify any folio slot in the book. No copyrighted text exists anywhere. */
export function pageSpec(folio: number): BookPageSpec {
  if (folio <= 0) return { folio: 0, kind: 'front-endpaper', hasFleuron: false };
  if (folio === 1) return { folio: 1, kind: 'title', hasFleuron: false };
  if (folio === PAGE_COUNT) return { folio: PAGE_COUNT, kind: 'colophon', hasFleuron: false };
  if (folio > PAGE_COUNT) return { folio: PAGE_COUNT + 1, kind: 'back-endpaper', hasFleuron: false };
  return { folio, kind: 'blank', hasFleuron: folio === 42 };
}

/** Proportional page-stack thickness (mm) shown on left and right fore-edges
 *  of the open book, given the current spread. Total paper stack = 3.2 mm. */
export function edgeThicknessMm(spread: number): { left: number; right: number } {
  const ratio = clamp(spread / MAX_SPREAD, 0, 1);
  const total = 3.2;
  return {
    left: Math.round((0.35 + ratio * (total - 0.7)) * 100) / 100,
    right: Math.round((0.35 + (1 - ratio) * (total - 0.7)) * 100) / 100,
  };
}

const RIBBON_KEY = 'hoja.t1.book.ribbon';

export function readSessionRibbon(fallback = 0): number {
  try {
    const raw = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(RIBBON_KEY) : null;
    if (raw === null) return fallback;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? clamp(Math.round(parsed), 0, MAX_SPREAD) : fallback;
  } catch {
    return fallback;
  }
}

export function writeSessionRibbon(spread: number): void {
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(RIBBON_KEY, String(clamp(Math.round(spread), 0, MAX_SPREAD)));
    }
  } catch {
    // Ignore storage errors in sandboxed/private sessions.
  }
}

export type SpringParams = {
  readonly stiffness: number;
  readonly damping: number;
  readonly mass: number;
};

export type SpringState = { value: number; velocity: number };

const MAX_DT = 0.05;
const SUBSTEP = 1 / 240;

export function stepSpring(
  state: SpringState,
  target: number,
  params: SpringParams,
  dtSec: number,
  epsilon = 0.0008,
): { value: number; velocity: number; settled: boolean } {
  let x = state.value;
  let v = state.velocity;
  let remaining = Math.min(MAX_DT, Math.max(0, dtSec));
  while (remaining > 0) {
    const h = Math.min(SUBSTEP, remaining);
    const acc = (-params.stiffness * (x - target) - params.damping * v) / params.mass;
    v += acc * h;
    x += v * h;
    remaining -= h;
  }
  if (Math.abs(x - target) < epsilon && Math.abs(v) < epsilon * 12) {
    return { value: target, velocity: 0, settled: true };
  }
  return { value: x, velocity: v, settled: false };
}

const LIGHT_LEN = Math.hypot(LIGHT.x, LIGHT.y, LIGHT.z) || 1;
const LX = LIGHT.x / LIGHT_LEN;
const LZ = LIGHT.z / LIGHT_LEN;

export function lambertTurnLight(progress: number): {
  frontShade: number;
  backShade: number;
  sheen: number;
  castAlpha: number;
  shadowSide: 'left' | 'right';
} {
  const p = clamp(progress, 0, 1);
  const theta = p * Math.PI;
  const frontDot = Math.sin(theta) * LX + Math.cos(theta) * LZ;
  const backDot = -Math.sin(theta) * LX - Math.cos(theta) * LZ;
  const flat = LZ;
  const activeDot = p < 0.5 ? frontDot : backDot;
  return {
    frontShade: clamp((flat - frontDot) * 0.42, 0, 0.3),
    backShade: clamp((flat - backDot) * 0.42, 0, 0.3),
    sheen: clamp((activeDot - flat) * 0.44, 0, 0.14),
    castAlpha: Math.sin(theta) * 0.22,
    shadowSide: p < 0.5 ? 'right' : 'left',
  };
}
