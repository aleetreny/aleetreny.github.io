import { geoConicConformal, geoNaturalEarth1, type GeoProjection } from 'd3-geo';
import { SHEET } from '../tokens';

export type Box = { x: number; y: number; w: number; h: number };

export const POSTER = { w: SHEET.h, h: SHEET.w } as const;
const MARGIN = 28;
const EUROPE_W = 800;
const RIGHT_X = MARGIN + EUROPE_W + 32;
const RIGHT_W = POSTER.w - MARGIN - RIGHT_X;

/** Europe takes most of the poster; a film of every photograph runs under it.
 *  The right column holds the title, the world and the sixty in order. */
export const boxes = {
  europe: { x: MARGIN, y: 26, w: EUROPE_W, h: Math.round(EUROPE_W * 466 / 616 * 10) / 10 },
  film: { x: MARGIN, y: 652, w: EUROPE_W, h: POSTER.h - 26 - 652 },
  title: { x: RIGHT_X, y: 26, w: RIGHT_W, h: 144 },
  world: { x: RIGHT_X, y: 200, w: RIGHT_W, h: Math.round(RIGHT_W * 222 / 485 * 10) / 10 },
  index: { x: RIGHT_X, y: 368, w: RIGHT_W, h: POSTER.h - 26 - 368 },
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
/** A fresh world projection in poster millimetres; the explorer draws its
 *  own, finer one from it. */
export const makeWorldProjection = (): GeoProjection => geoNaturalEarth1()
  .rotate([-18, 0])
  .fitExtent(inner(boxes.world, 8), worldExtent)
  .clipExtent(inner(boxes.world, 0));
export const worldProjection: GeoProjection = makeWorldProjection();
