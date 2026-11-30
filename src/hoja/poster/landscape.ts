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

import type { GeoProjection } from 'd3-geo';
import { cellOf, type VersoFaceId } from '../sheet/ids';
import { SHEET } from '../tokens';
import { bi, tx, type Bi, type Lang } from '../i18n';
import { anchors, stamps, type LonLat } from './data';
import { PLACES } from './places';

import { boxes, europeProjection, worldProjection, type Box } from './plateGeometry';

export { boxes, europeProjection, POSTER, worldProjection, type Box } from './plateGeometry';

/** The face's crop of the poster, in poster millimetres. */
export function cropOf(id: VersoFaceId): Box {
  const { col, row } = cellOf(id);
  return { x: row * SHEET.faceH, y: col * SHEET.faceW, w: SHEET.faceH, h: SHEET.faceW };
}

export const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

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

export const MARK = { europe: 6.4, world: 4.2 };

/** One disc per place named on a stamp; a place visited on several trips is
 *  one disc that lists every year. */
export type PlaceMark = {
  key: string;
  name: Bi;
  stamps: Stamp[];
  slug: string;
  europe?: { x: number; y: number };
  world: { x: number; y: number };
};
const inside = (at: { x: number; y: number } | undefined, box: Box) =>
  at && at.x >= box.x && at.x <= box.x + box.w && at.y >= box.y && at.y <= box.y + box.h ? at : undefined;
export const placeMarks: PlaceMark[] = (() => {
  const marks = new Map<string, PlaceMark>();
  for (const { stamp, slug } of stampMarks) {
    const places = PLACES[stamp.id] ?? [];
    for (const [es, en, lon, lat] of places) {
      const key = `${lon.toFixed(2)},${lat.toFixed(2)}`;
      const known = marks.get(key);
      if (known) {
        known.stamps.push(stamp);
        known.slug = slug;
        continue;
      }
      const world = project(worldProjection, [lon, lat]);
      if (!world) continue;
      marks.set(key, {
        key, name: { es, en }, stamps: [stamp], slug, world: inside(world, boxes.world) ?? world,
        europe: inside(project(europeProjection, [lon, lat]), boxes.europe),
      });
    }
  }
  return [...marks.values()];
})();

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

/** Stamps grouped by the year they were stamped, oldest year first. */
export const stampsPerYear = (() => {
  const groups = new Map<string, StampMark[]>();
  for (const mark of stampMarks) groups.set(mark.stamp.year, [...(groups.get(mark.stamp.year) ?? []), mark]);
  return [...groups].sort(([a], [b]) => a.localeCompare(b)).map(([year, marks]) => ({ year, marks }));
})();

export const years = (() => {
  const all = stamps.map(({ year }) => year).sort();
  return `${all[0]}–${all.at(-1)}`;
})();

export const POSTER_SLUGS = stampMarks.map(({ slug }) => slug);

export const posterText = {
  kicker: bi('Cara B · Reverso', 'Side B · Verso'),
  title: bi('Lo demás', 'The rest'),
  subtitle: bi('Sellos de pasaporte', 'Passport stamps'),
  europe: bi('Europa', 'Europe'),
  world: bi('El mundo', 'The world'),
  index: bi('Países', 'Countries'),
  perYear: bi('Sellos por año', 'Stamps per year'),
  stamps: bi('sellos', 'stamps'),
  countries: bi('países', 'countries'),
  years: bi('años', 'years'),
} satisfies Record<string, Bi>;
