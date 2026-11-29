// Pure passport data & layout logic: parses all 60 stamps from the fixture,
// maps their inks to Una hoja's three spot inks, lays them out in leaf mm
// without clipping or hiding neighbours, and generates deterministic rubber
// stamp imperfections and UV security printing geometry.

import siteSettingsFixture from '../../../../fixtures/site-settings.json';
import { clamp, hashString, mulberry32 } from '../../../lib/world/rng';

export type StampInk = 'navy' | 'blue' | 'lime';
export type StampShape = 'round' | 'rect' | 'oval' | 'shield';
export type TransportMark = 'air' | 'rail' | 'sea' | 'road';

export type RawStamp = {
  id: string;
  code: string;
  place: unknown;
  city: unknown;
  year: string;
  page: number;
  x: number;
  y: number;
  rot: number;
  ink: StampInk;
  sourceInk: string;
  shape: StampShape;
  note: unknown;
  assetUrl?: string;
};

export type PlacedStamp = RawStamp & {
  /** Center X in leaf millimetres (0..LEAF_W). */
  cx: number;
  /** Center Y in leaf millimetres (0..LEAF_H). */
  cy: number;
  /** Unrotated stamp width in mm. */
  w: number;
  /** Unrotated stamp height in mm. */
  h: number;
};

export type StampImperfection = {
  inkAlpha: number;
  doubleDx: number;
  doubleDy: number;
  dashPattern: string;
  breakAngle: number;
  transport: TransportMark;
  serial: string;
};

export type UvFibre = {
  d: string;
  tone: 'lime' | 'blueSoft';
  opacity: number;
};

/** Physical passport leaf inside the 88 × 125 mm ICAO TD3 covers. */
export const LEAF_W = 85;
export const LEAF_H = 121;
export const TOTAL_PAGES = 16;

/** Real rubber-stamp impression footprints in mm on an 85 × 121 mm leaf. */
export const STAMP_SIZE_MM: Record<StampShape, { w: number; h: number }> = {
  round: { w: 25, h: 25 },
  oval: { w: 28, h: 20 },
  rect: { w: 30, h: 19 },
  shield: { w: 23, h: 25 },
};

const NAVY_INKS = new Set(['ink', 'violet', 'indigo', 'plum', 'rose', 'magenta']);
const BLUE_INKS = new Set(['teal', 'sapphire', 'blue', 'cyan', 'rust', 'coral', 'orange']);
const LIME_INKS = new Set(['green', 'forest', 'olive', 'ochre', 'mint']);
const VALID_SHAPES = new Set<StampShape>(['round', 'rect', 'oval', 'shield']);

/** Map any legacy 18-ink stamp colour onto Una hoja's three spot inks. */
export function mapStampInk(rawInk: string): StampInk {
  const key = rawInk.trim().toLowerCase();
  if (NAVY_INKS.has(key)) return 'navy';
  if (BLUE_INKS.has(key)) return 'blue';
  if (LIME_INKS.has(key)) return 'lime';
  return 'navy';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Parse the raw fixture array into typed stamps while keeping localised text
 *  maps intact so switching ES/EN updates every stamp live. */
export function parsePassportStamps(rawList: unknown): RawStamp[] {
  if (!Array.isArray(rawList)) return [];
  const out: RawStamp[] = [];
  for (const item of rawList) {
    if (!isRecord(item) || typeof item.code !== 'string') continue;
    const rawInk = typeof item.ink === 'string' ? item.ink : 'ink';
    const rawShape = typeof item.shape === 'string' ? item.shape : 'round';
    const shape: StampShape = VALID_SHAPES.has(rawShape as StampShape)
      ? (rawShape as StampShape)
      : 'round';
    const page = typeof item.page === 'number' && Number.isFinite(item.page)
      ? Math.max(1, Math.round(item.page))
      : 1;
    out.push({
      id: typeof item.id === 'string' && item.id ? item.id : `stamp-${item.code.toLowerCase()}-${out.length}`,
      code: item.code.slice(0, 3).toUpperCase(),
      place: item.place ?? item.code,
      city: item.city ?? '',
      year: typeof item.year === 'string' ? item.year : String(item.year ?? ''),
      page,
      x: typeof item.x === 'number' && Number.isFinite(item.x) ? clamp(item.x, 0, 100) : 20,
      y: typeof item.y === 'number' && Number.isFinite(item.y) ? clamp(item.y, 0, 100) : 20,
      rot: typeof item.rot === 'number' && Number.isFinite(item.rot) ? clamp(item.rot, -45, 45) : 0,
      ink: mapStampInk(rawInk),
      sourceInk: rawInk,
      shape,
      note: item.note ?? '',
      assetUrl: typeof item.assetUrl === 'string' && item.assetUrl ? item.assetUrl : undefined,
    });
  }
  return out;
}

/** Compute the axis-aligned bounding box of a rotated stamp in mm. */
export function rotatedStampBounds(shape: StampShape, rotDeg: number): { bw: number; bh: number } {
  const { w, h } = STAMP_SIZE_MM[shape];
  const rad = (rotDeg * Math.PI) / 180;
  const c = Math.abs(Math.cos(rad));
  const s = Math.abs(Math.sin(rad));
  return {
    bw: w * c + h * s,
    bh: w * s + h * c,
  };
}

/** Lay out stamps belonging to a single passport leaf in mm coordinates.
 *  Preserves the authored scatter (x%, y%, rot) while clamping rotated bounds
 *  inside printable margins and gently separating severe overlaps. */
export function layoutLeafStamps(
  stamps: readonly RawStamp[],
  side: 'left' | 'right',
  leafW = LEAF_W,
  leafH = LEAF_H,
): PlacedStamp[] {
  // Keep outer margins crisp and leave slightly wider breathing room at the spine gutter.
  const marginLeft = side === 'right' ? 7.5 : 5;
  const marginRight = side === 'left' ? 7.5 : 5;
  const marginTop = 12.5;
  const marginBottom = 13.5;

  const placed: PlacedStamp[] = stamps.map((stamp) => {
    const { w, h } = STAMP_SIZE_MM[stamp.shape];
    const { bw, bh } = rotatedStampBounds(stamp.shape, stamp.rot);
    // Fixture x,y are top-left percentages in 0..80 range; convert to center mm.
    const rawCx = (stamp.x / 100) * leafW + w * 0.45;
    const rawCy = (stamp.y / 100) * leafH + h * 0.45;
    const minCx = marginLeft + bw / 2;
    const maxCx = Math.max(minCx, leafW - marginRight - bw / 2);
    const minCy = marginTop + bh / 2;
    const maxCy = Math.max(minCy, leafH - marginBottom - bh / 2);
    return {
      ...stamp,
      w,
      h,
      cx: clamp(rawCx, minCx, maxCx),
      cy: clamp(rawCy, minCy, maxCy),
    };
  });

  // Mild deterministic repulsion so stamps can overlap a tiny realistic edge
  // (up to ~2 mm like real immigration stamps) without hiding each other.
  for (let pass = 0; pass < 8; pass += 1) {
    let moved = false;
    for (let i = 0; i < placed.length; i += 1) {
      for (let j = i + 1; j < placed.length; j += 1) {
        const a = placed[i];
        const b = placed[j];
        const minDist = (Math.min(a.w, a.h) + Math.min(b.w, b.h)) * 0.48;
        const dx = b.cx - a.cx;
        const dy = b.cy - a.cy;
        const dist = Math.hypot(dx, dy);
        if (dist >= minDist) continue;
        const ux = dist > 0.01 ? dx / dist : (i % 2 === 0 ? 1 : -1);
        const uy = dist > 0.01 ? dy / dist : 0.4;
        const push = (minDist - dist) * 0.52;
        a.cx -= ux * push;
        a.cy -= uy * push;
        b.cx += ux * push;
        b.cy += uy * push;
        moved = true;
      }
    }
    // Re-clamp inside safe printable margins after each pass.
    for (const s of placed) {
      const { bw, bh } = rotatedStampBounds(s.shape, s.rot);
      const minCx = marginLeft + bw / 2;
      const maxCx = Math.max(minCx, leafW - marginRight - bw / 2);
      const minCy = marginTop + bh / 2;
      const maxCy = Math.max(minCy, leafH - marginBottom - bh / 2);
      s.cx = Math.round(clamp(s.cx, minCx, maxCx) * 100) / 100;
      s.cy = Math.round(clamp(s.cy, minCy, maxCy) * 100) / 100;
    }
    if (!moved) break;
  }

  return placed;
}

const TRANSPORTS: readonly TransportMark[] = ['air', 'rail', 'sea', 'road'];

/** Deterministic rubber-ink imperfections per stamp: slight dry spots, rock
 *  shift on the double ring, ink density, and immigration port serial code. */
export function stampImperfection(id: string): StampImperfection {
  const rng = mulberry32(hashString(id));
  const inkAlpha = 0.8 + rng() * 0.14;
  const doubleDx = (rng() - 0.5) * 0.36;
  const doubleDy = (rng() - 0.5) * 0.36;
  const seg1 = (10 + rng() * 14).toFixed(1);
  const gap1 = (0.35 + rng() * 0.65).toFixed(2);
  const seg2 = (6 + rng() * 11).toFixed(1);
  const gap2 = (0.25 + rng() * 0.55).toFixed(2);
  const breakAngle = Math.round(rng() * 360);
  const transport = TRANSPORTS[Math.floor(rng() * TRANSPORTS.length)];
  const serial = String(Math.floor(100 + rng() * 899));
  return {
    inkAlpha: Math.round(inkAlpha * 100) / 100,
    doubleDx: Math.round(doubleDx * 100) / 100,
    doubleDy: Math.round(doubleDy * 100) / 100,
    dashPattern: `${seg1} ${gap1} ${seg2} ${gap2}`,
    breakAngle,
    transport,
    serial,
  };
}

/** Deterministic UV-fluorescent security fibres scattered across a leaf. */
export function uvFibresForPage(page: number, count = 20): UvFibre[] {
  const rng = mulberry32(hashString(`hoja-uv-page-${page}`));
  const fibres: UvFibre[] = [];
  for (let i = 0; i < count; i += 1) {
    const x0 = 5 + rng() * (LEAF_W - 10);
    const y0 = 8 + rng() * (LEAF_H - 16);
    const angle = rng() * Math.PI * 2;
    const len = 3.2 + rng() * 3.8;
    const bend = (rng() - 0.5) * 2.6;
    const mx = x0 + Math.cos(angle) * (len * 0.5) - Math.sin(angle) * bend;
    const my = y0 + Math.sin(angle) * (len * 0.5) + Math.cos(angle) * bend;
    const x1 = x0 + Math.cos(angle) * len;
    const y1 = y0 + Math.sin(angle) * len;
    fibres.push({
      d: `M${x0.toFixed(2)},${y0.toFixed(2)} Q${mx.toFixed(2)},${my.toFixed(2)} ${x1.toFixed(2)},${y1.toFixed(2)}`,
      tone: i % 4 === 0 ? 'blueSoft' : 'lime',
      opacity: Math.round((0.55 + rng() * 0.42) * 100) / 100,
    });
  }
  return fibres;
}

/** Epitrochoid / guilloché rosette path in mm, for passport security printing. */
export function buildGuillochePath(
  cx: number,
  cy: number,
  outerR: number,
  lobeCount: number,
  amplitude: number,
  steps = 220,
): string {
  const pts: string[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = (i / steps) * Math.PI * 2;
    const r = outerR + amplitude * Math.sin(lobeCount * t) + amplitude * 0.35 * Math.cos(lobeCount * 2 * t);
    const x = cx + r * Math.cos(t);
    const y = cy + r * Math.sin(t);
    pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`);
  }
  return `${pts.join(' ')} Z`;
}

const fixturePassport = (siteSettingsFixture as Array<{ key: string; value: unknown }>)
  .find((row) => row.key === 'board.passport')?.value;

export const PASSPORT_STAMPS: readonly RawStamp[] = parsePassportStamps(fixturePassport);

export const PASSPORT_STATS = (() => {
  const codes = new Set(PASSPORT_STAMPS.map((s) => s.code));
  const years = PASSPORT_STAMPS.map((s) => Number(s.year)).filter((n) => Number.isFinite(n) && n > 1990);
  return {
    total: PASSPORT_STAMPS.length,
    countries: codes.size,
    firstYear: years.length ? Math.min(...years) : 2021,
    lastYear: years.length ? Math.max(...years) : 2026,
    pages: Math.max(TOTAL_PAGES, ...PASSPORT_STAMPS.map((s) => s.page)),
  };
})();
