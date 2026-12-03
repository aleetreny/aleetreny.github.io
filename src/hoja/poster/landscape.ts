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
import { bi, type Bi } from '../i18n';
import { anchors, stamps, type LonLat } from './data';
import { CITIES, COUNTRY_NAMES, TIERS } from './cities';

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

export const MARK = { europe: 6.4, world: 2.6 };

/** One disc per city, each with its own photograph (cities.ts). */
export type PlaceMark = {
  key: string;
  name: Bi;
  /** Country, ISO alpha-2, and its name. */
  code: string;
  country: Bi;
  /** Image key for imageSource: a stored stamp photograph or a local one. */
  photo: string;
  slug: string;
  europe?: { x: number; y: number };
  world: { x: number; y: number };
};
const inside = (at: { x: number; y: number } | undefined, box: Box) =>
  at && at.x >= box.x && at.x <= box.x + box.w && at.y >= box.y && at.y <= box.y + box.h ? at : undefined;
const countryNames: Record<string, Bi> = {
  ...Object.fromEntries(stamps.map((stamp) => [stamp.code, stamp.place])),
  ...COUNTRY_NAMES,
};
const slugOf = (es: string) => `place:${es.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
export const placeMarks: PlaceMark[] = CITIES.flatMap((city) => {
  const photo = 'file' in city.photo ? `local:places/${city.photo.file}` : stamps.find(({ id }) => id === (city.photo as { stamp: string }).stamp)?.assetUrl;
  const world = project(worldProjection, [city.lon, city.lat]);
  if (!photo || !world) return [];
  const slug = slugOf(city.es);
  return [{
    key: slug, slug, name: { es: city.es, en: city.en ?? city.es }, code: city.code, country: countryNames[city.code] ?? { es: city.code, en: city.code },
    photo, world: inside(world, boxes.world) ?? world, europe: inside(project(europeProjection, [city.lon, city.lat]), boxes.europe),
  }];
});
export const PLACE_SLUGS = placeMarks.map(({ slug }) => slug);
export const COUNTRY_COUNT = new Set(placeMarks.map(({ code }) => code)).size;

/** The tier list, each country with its name, its tier and all its cities
 *  (none for a country without a photograph). A country with cities opens
 *  as one article, `country:<code>`, with every city's photograph in turn. */
export type TierCountry = { code: string; name: Bi; tier: string; label: Bi; slug?: string; cities: PlaceMark[] };
export const tierList = TIERS.map(({ tier, label, codes }) => ({
  tier, label,
  countries: codes.map((code): TierCountry => {
    const cities = placeMarks.filter((mark) => mark.code === code);
    return { code, name: countryNames[code] ?? { es: code, en: code }, tier, label, slug: cities.length ? `country:${code}` : undefined, cities };
  }),
}));
export const tierCountries = tierList.flatMap(({ countries }) => countries.filter(({ slug }) => slug));
export const COUNTRY_SLUGS = tierCountries.map(({ slug }) => slug as string);
export const countryBySlug = (slug: string) => tierCountries.find((country) => country.slug === slug);

/** Years in order, each with its stamps oldest first: the chapters. */
export const chapters = (() => {
  const byYear = new Map<string, StampMark[]>();
  for (const mark of stampMarks) byYear.set(mark.stamp.year, [...(byYear.get(mark.stamp.year) ?? []), mark]);
  return [...byYear].map(([year, marks]) => ({ year, marks }));
})();

/** Memories pinned to the Europe map, by stamp number (oldest is 1), at a
 *  spot in open sea or empty land, in millimetres from the map's top-left
 *  corner. Every card is the same print: the photograph fills its frame. */
export const CALLOUT = { w: 88, photo: 56, caption: 19 };
export const CALLOUTS: readonly { n: number; x: number; y: number }[] = [
  { n: 35, x: 10, y: 12 },   // Iceland
  { n: 59, x: 300, y: 10 },  // Bergen and the fjords
  { n: 58, x: 600, y: 12 },  // Helsinki, Rovaniemi and Levi
  { n: 15, x: 690, y: 170 }, // Vilnius and Kaunas, in the empty east
  { n: 27, x: 150, y: 175 }, // Amsterdam, the Dam
  { n: 25, x: 120, y: 330 }, // Brussels and Bruges
  { n: 13, x: 16, y: 452 },  // the Azores
  { n: 1, x: 252, y: 500 },  // Sardinia
  { n: 36, x: 700, y: 470 }, // Cyprus
];

export const POSTER_SLUGS = stampMarks.map(({ slug }) => slug);

/** The city a pinned card shows: the one that kept that stamp's photograph,
 *  with the note written for it. */
export function cardCity(n: number) {
  const stamp = stampMarks.find((mark) => mark.n === n)?.stamp;
  const city = stamp && placeMarks.find(({ photo }) => photo === stamp.assetUrl);
  return city ? { city, note: stamp.note } : undefined;
}

export const posterText = {
  title: bi('Lo demás', 'The rest'),
  lede: bi(
    'Viajar es una manera preciosa de conocer tu versión más genuina: tanta experiencia rara aleja cualquier máscara. Y las fotos son justo la inmortalización de ese momento de transparencia; puedes llegar a conocer muy bien a una persona solo con esto :)',
    'Travelling is a beautiful way to meet your most genuine self: so much strange experience strips away any mask. And the photos are exactly that moment of transparency, kept for good; you can get to know a person very well from these alone :)',
  ),
  world: bi('El mundo', 'The world'),
  explore: bi('Explorar el mapa', 'Explore the map'),
  index: bi('Tier list de países', 'Country tier list'),
  film: bi('La película', 'The film'),
} satisfies Record<string, Bi>;
