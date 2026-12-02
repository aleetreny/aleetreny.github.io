import { snapshotSettings } from '../content/snapshot';
import { snapshotPassport } from '../content/snapshot/passport';
import imageManifest from '../../content/board-images.json';
import { bi, type Bi } from '../i18n';
export type LonLat = [longitude: number, latitude: number];

type Stamp = {
  id: string;
  city: Bi;
  place: Bi;
  code: string;
  year: string;
  note: Bi;
  ink: string;
  shape: 'round' | 'rect' | 'oval' | 'shield';
  page: number;
  assetUrl: string;
};

type Photograph = {
  id: string;
  assetUrl: string;
  caption: string | Bi;
  imageFrame?: { x: number; y: number; scale: number };
};

type MarginalNote = { id: string; text: Bi };
type Scrap = { id: string; kind: string };

const fixture = snapshotSettings;
const board = fixture.board as { polaroids: Photograph[]; marginalia: MarginalNote[]; cards: (Scrap & { type: string })[] };
export const stamps = snapshotPassport as Stamp[];
export const photos = board.polaroids;
export const notes = board.marginalia;
export const scraps = board.cards.filter(({ type }) => type === 'scrap');

const images: Record<string, { variants: { path: string }[] }> = imageManifest;

export function photoSource(url: string, full: boolean) {
  const variants = images[url]?.variants;
  const variant = full ? variants?.at(-1) : variants?.[0];
  return variant ? import.meta.env.BASE_URL + variant.path : url;
}

export type Region = 'europe' | 'north' | 'south' | 'gulf' | 'east';
type Anchor = { point: LonLat; region: Region; name?: Bi; regional?: true };

const europe = (point: LonLat, name?: Bi): Anchor => ({ region: 'europe', point, name });
const regional = (point: LonLat): Anchor => ({ ...europe(point), regional: true });
const inset = (region: Region, point: LonLat, name?: Bi): Anchor => ({ region, point, name });

// WGS84 [longitude, latitude]. City points reviewed against Natural Earth
// Populated Places and GeoNames. A multi-stop stamp uses a named stop, with
// its full itinerary preserved in the reprint. A dagger denotes a geographic
// reference point for an island, mountain range or country-level stamp.
// CocoCay is Little Stirrup Cay in the Berry Islands (Wikidata Q10645506).
export const anchors: Readonly<Partial<Record<string, Anchor>>> = {
  'stamp-py': regional([9.12, 40.32]), // Sardinia, island interior
  'stamp-sk': inset('north', [-80.19, 25.77]),
  'stamp-no': regional([9.52, 47.14]), // Vaduz
  'stamp-se': europe([11.58, 48.14]),
  'stamp-uk': inset('north', [-77.94, 25.82]),
  'stamp-us': europe([8.54, 47.37], bi('Zúrich', 'Zurich')),
  'stamp-at': inset('north', [-70.03, 12.52]),
  'stamp-cz': inset('north', [-68.93, 12.11]),
  'stamp-hu': europe([-0.13, 51.51]),
  'stamp-lt': europe([7.59, 47.56]),
  'stamp-bg': europe([7.85, 48.00]), // Freiburg im Breisgau
  'stamp-fr': europe([7.36, 48.08], bi('Colmar', 'Colmar')),
  'stamp-be': regional([-25.67, 37.74]), // Ponta Delgada, São Miguel
  'stamp-it': europe([24.11, 56.95]),
  'stamp-hr': europe([25.28, 54.69], bi('Vilna', 'Vilnius')),
  'stamp-gr': europe([28.98, 41.01], bi('Estambul', 'Istanbul')),
  'stamp-pt': europe([27.92, 43.22], bi('Varna', 'Varna')),
  'stamp-ma': europe([26.10, 44.43], bi('Bucarest', 'Bucharest')),
  'stamp-ic': inset('east', [139.69, 35.69], bi('Tokio', 'Tokyo')),
  'stamp-es': europe([15.98, 45.81]),
  'stamp-mt9wbhbx': europe([16.37, 48.21]),
  'stamp-mta178om': europe([16.61, 49.20]),
  'stamp-mta17dxj': europe([19.04, 47.50]),
  'stamp-mta17etd': europe([14.51, 46.05], bi('Liubliana', 'Ljubljana')),
  'stamp-mta1h7t1': europe([4.35, 50.85], bi('Bruselas', 'Brussels')),
  'stamp-mta1heid': europe([17.11, 48.15]),
  'stamp-mta1hesl': europe([4.89, 52.37]),
  'stamp-mta1hf2m': europe([9.11, 55.73], bi('Billund', 'Billund')),
  'stamp-mta1hqc8': europe([14.42, 50.09]),
  'stamp-mta1hqo4': europe([12.34, 45.44], bi('Venecia', 'Venice')),
  'stamp-mta1hqvi': europe([11.39, 47.26]),
  'stamp-mta1hr7d': europe([12.10, 49.02], bi('Ratisbona', 'Regensburg')),
  'stamp-mta1yuq6': europe([18.07, 59.33]),
  'stamp-mta1zv02': regional([-21.90, 64.15]), // Reykjavík
  'stamp-mta1zvad': europe([18.65, 54.35], bi('Gdansk', 'Gdańsk')),
  'stamp-mta1zvot': regional([33.36, 35.17]), // Nicosia
  'stamp-mta21aza': europe([25.73, 66.50], bi('Rovaniemi', 'Rovaniemi')),
  'stamp-mta21ba2': regional([20.13, 49.17]), // High Tatras, Gerlachovský štít
  'stamp-mta21bix': regional([44.51, 40.18]), // Yerevan
  'stamp-mta21ces': europe([44.83, 41.72], bi('Tiflis', 'Tbilisi')),
  'stamp-mta21ivd': europe([-0.13, 51.51]),
  'stamp-mta2lbv8': europe([15.23, 44.12], bi('Zadar', 'Zadar')),
  'stamp-mta2lc1x': europe([19.92, 39.62]), // Corfu town
  'stamp-mta2lcd1': inset('east', [126.98, 37.57], bi('Seúl', 'Seoul')),
  'stamp-mta2lclk': regional([7.45, 46.95]), // Bern
  'stamp-mta2lcr4': europe([19.94, 50.06]),
  'stamp-mta2lcwo': inset('north', [-79.38, 43.65], bi('Toronto', 'Toronto')),
  'stamp-mta2ld6b': inset('north', [-74.01, 40.71], bi('Nueva York', 'New York')),
  'stamp-mta2lryo': europe([6.13, 45.90]),
  'stamp-mta353gv': europe([0.90, 51.89], bi('Colchester', 'Colchester')),
  'stamp-mta353nk': regional([14.51, 35.90]), // Valletta
  'stamp-mta3540j': europe([7.75, 48.58]),
  'stamp-mta9tzjo': inset('south', [-57.64, -25.28], bi('Asunción', 'Asunción')),
  'stamp-mta9tzv6': inset('south', [-68.30, -54.81], bi('Ushuaia', 'Ushuaia')),
  'stamp-mta9u1is': inset('south', [-43.17, -22.91]),
  'stamp-mta9u1yc': inset('south', [-46.63, -23.55]),
  'stamp-mta9u2ay': inset('east', [100.50, 13.76], bi('Bangkok', 'Bangkok')),
  'stamp-mtaa6ngn': europe([24.80, 67.81], bi('Levi', 'Levi')),
  'stamp-mtaa6tpb': europe([5.32, 60.39], bi('Bergen', 'Bergen')),
  'stamp-mtaa6vck': inset('gulf', [54.37, 24.45]),
};
