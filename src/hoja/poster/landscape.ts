// The verso, laid out as one landscape poster.
//
// Turned over, the sheet takes a quarter turn on the table (engine/sheet.ts,
// SPIN), so its back reads as a landscape A0: 1189 × 841 mm. It is designed to
// be read whole, at about one CSS pixel per millimetre, so every type size
// below is also roughly its size in pixels on a laptop screen.
//
// Poster coordinates (u right, v down, in mm) relate to the recto by
// (u, v) = (y, x): the panel in recto column `col`, row `row` shows the
// poster crop u ∈ [row·H, (row+1)·H], v ∈ [col·W, (col+1)·W], with
// W × H the A4 face. Inside that face the crop is turned a quarter, see
// faces.tsx.

import { geoConicConformal, geoNaturalEarth1, type GeoProjection } from 'd3-geo';
import { cellOf, type VersoFaceId } from '../sheet/ids';
import { SHEET } from '../tokens';
import { bi, tx, type Bi, type Lang } from '../i18n';
import { anchors, photos, stamps, type LonLat } from './data';

export type Box = { x: number; y: number; w: number; h: number };

export const POSTER = { w: SHEET.h, h: SHEET.w } as const;
const MARGIN = 28;
const GUTTER = 32;
const LEFT_W = 616;
const RIGHT_X = MARGIN + LEFT_W + GUTTER;
const RIGHT_W = POSTER.w - MARGIN - RIGHT_X;

export const boxes = {
  title: { x: MARGIN, y: 26, w: LEFT_W, h: 140 },
  europe: { x: MARGIN, y: 186, w: LEFT_W, h: 424 },
  sheet: { x: MARGIN, y: 632, w: LEFT_W, h: POSTER.h - 26 - 632 },
  stats: { x: RIGHT_X, y: 26, w: RIGHT_W, h: 140 },
  world: { x: RIGHT_X, y: 186, w: RIGHT_W, h: 236 },
  index: { x: RIGHT_X, y: 446, w: RIGHT_W, h: POSTER.h - 26 - 446 },
} satisfies Record<string, Box>;

/** The face's crop of the poster, in poster millimetres. */
export function cropOf(id: VersoFaceId): Box {
  const { col, row } = cellOf(id);
  return { x: row * SHEET.faceH, y: col * SHEET.faceW, w: SHEET.faceH, h: SHEET.faceW };
}

export const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

// Europe: Lambert conformal conic, standard parallels 40° and 64°, fitted
// to the European stamps with a margin. The world: Natural Earth.
const inner = (box: Box, pad: number): [[number, number], [number, number]] =>
  [[box.x + pad, box.y + pad], [box.x + box.w - pad, box.y + box.h - pad]];

const europeExtent = { type: 'MultiPoint' as const, coordinates: [[-28, 34], [47, 34], [-14, 71], [36, 71]] };
export const europeProjection: GeoProjection = geoConicConformal()
  .parallels([40, 64]).rotate([-12, 0])
  .fitExtent(inner(boxes.europe, 10), europeExtent)
  .clipExtent(inner(boxes.europe, 0));

const worldExtent = { type: 'MultiPoint' as const, coordinates: [[-112, -57], [148, -57], [-112, 71], [148, 71]] };
export const worldProjection: GeoProjection = geoNaturalEarth1()
  .rotate([-18, 0])
  .fitExtent(inner(boxes.world, 8), worldExtent)
  .clipExtent(inner(boxes.world, 0));

const project = (projection: GeoProjection, point: LonLat) => {
  const at = projection(point) as [number, number] | null;
  return at ? { x: at[0], y: at[1] } : undefined;
};

export type Stamp = (typeof stamps)[number];
export type StampMark = {
  stamp: Stamp;
  slug: string;
  n: number;
  europe?: { x: number; y: number };
  world: { x: number; y: number };
};

// Numbered by date, oldest first, so a number also reads as an order.
const byDate = [...stamps].sort((a, b) => a.year.localeCompare(b.year) || a.page - b.page || a.id.localeCompare(b.id));
export const stampMarks: StampMark[] = byDate.flatMap((stamp, i) => {
  const anchor = anchors[stamp.id];
  if (!anchor) return [];
  const world = project(worldProjection, anchor.point);
  if (!world) return [];
  const europe = anchor.region === 'europe' ? project(europeProjection, anchor.point) : undefined;
  return [{ stamp, slug: `stamp:${stamp.id}`, n: i + 1, europe, world }];
});

export const MARK = { europe: 7.2, world: 4.6 };

export type CountryLine = { name: string; code: string; count: number; years: string; slugs: string[] };
export function countryIndex(lang: Lang): CountryLine[] {
  const groups = new Map<string, StampMark[]>();
  for (const mark of stampMarks) {
    const key = tx(mark.stamp.place, lang);
    groups.set(key, [...(groups.get(key) ?? []), mark]);
  }
  return [...groups].map(([name, marks]) => {
    const years = [...new Set(marks.map(({ stamp }) => stamp.year))].sort();
    return {
      name, code: marks[0].stamp.code, count: marks.length, slugs: marks.map(({ slug }) => slug),
      years: years.length > 1 ? `${years[0]}–${years.at(-1)!.slice(2)}` : years[0],
    };
  }).sort((a, b) => a.name.localeCompare(b.name, lang));
}

export const years = (() => {
  const all = stamps.map(({ year }) => year).sort();
  return `${all[0]}–${all.at(-1)}`;
})();

// The contact sheet: seven frames a row, each a 4:3 window the photograph is
// fitted into whole.
const COLUMNS = 7;
const FRAME_GAP = 10;
const HEADER = 22;
const frameW = (boxes.sheet.w - FRAME_GAP * (COLUMNS - 1)) / COLUMNS;
const frameH = Math.min(frameW * 0.75, (boxes.sheet.h - HEADER - FRAME_GAP) / 2 - 12);
export type PhotoFrame = { photo: (typeof photos)[number]; slug: string; n: number; box: Box };
export const photoFrames: PhotoFrame[] = photos.map((photo, i) => ({
  photo, slug: `photo:${photo.id}`, n: i + 1,
  box: {
    x: boxes.sheet.x + (i % COLUMNS) * (frameW + FRAME_GAP),
    y: boxes.sheet.y + HEADER + Math.floor(i / COLUMNS) * (frameH + 12 + FRAME_GAP),
    w: frameW, h: frameH,
  },
}));

export const POSTER_SLUGS = [...stampMarks.map(({ slug }) => slug), ...photoFrames.map(({ slug }) => slug)];

export const posterText = {
  kicker: bi('Una hoja · Cara B · Reverso', 'One sheet · Side B · Verso'),
  title: bi('Lo demás', 'The rest'),
  subtitle: bi('Sellos de pasaporte y fotografías', 'Passport stamps and photographs'),
  europe: bi('Europa', 'Europe'),
  world: bi('El mundo', 'The world'),
  sheet: bi('Hoja de contactos', 'Contact sheet'),
  index: bi('Países', 'Countries'),
  stamps: bi('sellos', 'stamps'),
  countries: bi('países', 'countries'),
  years: bi('años', 'years'),
} satisfies Record<string, Bi>;
