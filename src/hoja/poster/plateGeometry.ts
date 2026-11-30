import { geoConicConformal, geoNaturalEarth1, type GeoProjection } from 'd3-geo';
import { SHEET } from '../tokens';

export type Box = { x: number; y: number; w: number; h: number };

export const POSTER = { w: SHEET.h, h: SHEET.w } as const;
const MARGIN = 28;
const GUTTER = 32;
const LEFT_W = 616;
const RIGHT_X = MARGIN + LEFT_W + GUTTER;
const RIGHT_W = POSTER.w - MARGIN - RIGHT_X;

export const boxes = {
  title: { x: MARGIN, y: 26, w: LEFT_W, h: 140 },
  europe: { x: MARGIN, y: 200, w: LEFT_W, h: 492 },
  perYear: { x: MARGIN, y: 716, w: LEFT_W, h: POSTER.h - 26 - 716 },
  stats: { x: RIGHT_X, y: 26, w: RIGHT_W, h: 140 },
  world: { x: RIGHT_X, y: 200, w: RIGHT_W, h: 222 },
  index: { x: RIGHT_X, y: 446, w: RIGHT_W, h: POSTER.h - 26 - 446 },
} satisfies Record<string, Box>;

// Europe: Lambert conformal conic, standard parallels 40° and 64°, fitted
// to the European stamps with a margin. The world: Natural Earth.
const inner = (box: Box, pad: number): [[number, number], [number, number]] =>
  [[box.x + pad, box.y + pad], [box.x + box.w - pad, box.y + box.h - pad]];

const europeExtent = { type: "MultiPoint" as const, coordinates: [[-28, 34], [47, 34], [12, 33], [-14, 71], [36, 71]] };
export const europeProjection: GeoProjection = geoConicConformal()
  .parallels([40, 64]).rotate([-12, 0])
  .fitExtent(inner(boxes.europe, 10), europeExtent)
  .clipExtent(inner(boxes.europe, 0));

const worldExtent = { type: 'MultiPoint' as const, coordinates: [[-112, -57], [148, -57], [-112, 71], [148, 71]] };
export const worldProjection: GeoProjection = geoNaturalEarth1()
  .rotate([-18, 0])
  .fitExtent(inner(boxes.world, 8), worldExtent)
  .clipExtent(inner(boxes.world, 0));
