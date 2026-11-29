import { cellOf, faceId, type VersoFaceId } from '../sheet/ids';
import { SHEET } from '../tokens';

export type Point = [number, number];
export type Box = { x: number; y: number; w: number; h: number };

export const CLEARANCE = 4;

export function posterCell(id: VersoFaceId): Box {
  const { col, row } = cellOf(id);
  return { x: (SHEET.cols - 1 - col) * SHEET.faceW, y: row * SHEET.faceH, w: SHEET.faceW, h: SHEET.faceH };
}

export function faceAt([x, y]: Point): VersoFaceId {
  return faceId('verso', SHEET.cols - 1 - Math.floor(x / SHEET.faceW), Math.floor(y / SHEET.faceH)) as VersoFaceId;
}

export function contains(outer: Box, inner: Box, inset = 0): boolean {
  return inner.x >= outer.x + inset && inner.y >= outer.y + inset &&
    inner.x + inner.w <= outer.x + outer.w - inset && inner.y + inner.h <= outer.y + outer.h - inset;
}

export function boxAt([x, y]: Point, w: number, h = w): Box {
  return { x: x - w / 2, y: y - h / 2, w, h };
}

export function overlaps(a: Box, b: Box, gap = 0): boolean {
  return a.x < b.x + b.w + gap && a.x + a.w + gap > b.x &&
    a.y < b.y + b.h + gap && a.y + a.h + gap > b.y;
}

export function clearOfCrease(box: Box): boolean {
  if (!contains({ x: 0, y: 0, w: SHEET.w, h: SHEET.h }, box, CLEARANCE)) return false;
  return contains(posterCell(faceAt([box.x, box.y])), box, CLEARANCE);
}
