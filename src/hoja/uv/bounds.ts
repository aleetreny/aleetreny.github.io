// Conservative bounding-box estimation for UV graffiti marks in paper mm.
// Used by automated tests to catch overflows and collisions before the browser
// ever renders the sheet.

import { tx, type Lang } from '../i18n';
import { HANDS } from './Graffiti';
import { fixedPoints, type Piece } from './kinds';

export type Rect = { x: number; y: number; r: number; b: number };

const rotateBox = (cx: number, cy: number, x0: number, y0: number, x1: number, y1: number, deg = 0): Rect => {
  if (!deg) return { x: x0, y: y0, r: x1, b: y1 };
  const a = (deg * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const corners = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([px, py]) => {
    const dx = px - cx;
    const dy = py - cy;
    return [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos] as const;
  });
  return {
    x: Math.min(...corners.map(([px]) => px)),
    y: Math.min(...corners.map(([, py]) => py)),
    r: Math.max(...corners.map(([px]) => px)),
    b: Math.max(...corners.map(([, py]) => py)),
  };
};

/** Estimated bounding box of a fixed-position piece (one with no DOM target).
 *  Returns null for target-anchored pieces (measured against the live DOM). */
export function fixedBounds(piece: Piece, lang: Lang): Rect | null {
  switch (piece.kind) {
    case 'tag': {
      if (!Array.isArray(piece.at)) return null;
      const [ax, ay] = piece.at;
      const hand = piece.font ?? 'stencil';
      const spec = HANDS[hand];
      const fs = piece.size * spec.scale;
      const lines = tx(piece.text, lang).split('\n');
      const maxLen = Math.max(...lines.map((line) => [...line].length));
      // Add letter-spacing allowance for stencil/sign hands.
      const tracking = hand === 'stencil' ? 0.08 : hand === 'sign' ? 0.12 : 0.02;
      const w = maxLen * fs * (spec.width + tracking);
      const anchor = piece.anchor ?? 'start';
      const x0 = anchor === 'start' ? ax : anchor === 'middle' ? ax - w / 2 : ax - w;
      const x1 = x0 + w;
      const asc = fs * 0.85;
      const desc = fs * 0.25 + (lines.length - 1) * fs * 1.08 + (piece.drip ? fs * 0.9 : 0);
      return rotateBox(ax, ay, x0, ay - asc, x1, ay + desc, piece.rot);
    }
    case 'doodle': {
      if (!Array.isArray(piece.at)) return null;
      const [ax, ay] = piece.at;
      const half = piece.w * 0.48;
      return rotateBox(ax, ay, ax - half, ay - half, ax + half, ay + half, piece.rot);
    }
    case 'ring': {
      if (!Array.isArray(piece.at)) return null;
      const [ax, ay] = piece.at;
      return rotateBox(ax, ay, ax - piece.rx * 1.08, ay - piece.ry * 1.08, ax + piece.rx * 1.08, ay + piece.ry * 1.08, piece.rot);
    }
    case 'arrow':
    case 'route': {
      const pts = fixedPoints(piece);
      if (!pts.length) return null;
      return {
        x: Math.min(...pts.map(([px]) => px)),
        y: Math.min(...pts.map(([, py]) => py)),
        r: Math.max(...pts.map(([px]) => px)),
        b: Math.max(...pts.map(([, py]) => py)),
      };
    }
    default:
      return null;
  }
}

export const boxOverlap = (a: Rect, b: Rect) => ({
  ox: Math.min(a.r, b.r) - Math.max(a.x, b.x),
  oy: Math.min(a.b, b.b) - Math.max(a.y, b.y),
});
