import { snapshotSettings } from '../content/snapshot';
import { faceOfTourStop, plateOf } from '../content/imposition';
import { FACES } from '../faces/registry';
import { focus, open, packet, spread, type Configuration, type SpreadSize } from '../engine';
import type { Bi, Lang } from '../i18n';
import { cellOf, isFaceId, RECTO_FACES, type FaceId } from '../sheet/ids';

type TourFixture = {
  stops: { id: string; label: Bi }[];
  bar: { backLabel: Bi; nextLabel: Bi; finishLabel: Bi; skipLabel: Bi };
};

const tour = snapshotSettings['board.tour'] as TourFixture;
const language = snapshotSettings['site.i18n'] as { primary: Lang; languages: { code: string; label: string }[] };

// The tour reads the recto in folio order, 01 to 16, row by row: the same
// order the faces are numbered in. Each stop keeps the board tour's own
// phrasing where the board has one.
const phrasing: Partial<Record<FaceId, Bi>> = {
  B1: { es: 'Cómo leer esta hoja', en: 'How to read this sheet' },
  A2: { es: 'Dos becas de posgrado', en: 'Two postgraduate scholarships' },
};
const strip = (label: Bi): Bi => ({ es: label.es.replace(/^\d+\s*·\s*/, ''), en: label.en.replace(/^\d+\s*·\s*/, '') });
export const TOUR = RECTO_FACES.map((face) => {
  const stop = tour.stops.find(({ id }) => faceOfTourStop(id) === face);
  const label = phrasing[face] ?? (stop ? strip(stop.label) : plateOf(face)!.title);
  return { id: stop?.id ?? `face-${face}`, face, label };
});
export const TOUR_LABELS = tour.bar;
export const LANG_NAMES = Object.fromEntries(language.languages.map(({ code, label }) => [code, label]));

export function initialLanguage(): Lang {
  try {
    const saved = localStorage.getItem('una-hoja-lang');
    if (saved === 'es' || saved === 'en') return saved;
  } catch { /* Optional storage. */ }
  const browser = navigator.language.split('-')[0];
  return browser === 'es' || browser === 'en' ? browser : language.primary;
}

export type VersoSection = 'mapa' | 'archivo';

export type Route =
  | { kind: 'packet' | 'recto' | 'cv' | 'table' }
  | { kind: 'verso'; section?: VersoSection }
  | { kind: 'face'; face: FaceId; slug: string | null }
  | { kind: 'spread'; size: SpreadSize };

export function readRoute(raw: string): Route {
  const [path, entry] = raw.replace(/^#?\/?/, '').split('?')[0].split('/');
  const slug = (() => {
    if (!entry) return null;
    try { return decodeURIComponent(entry); } catch { return null; }
  })();
  if (isFaceId(path.toUpperCase())) {
    const face = path.toUpperCase() as FaceId;
    // The back has no face of its own to stand on: a bare verso face is the
    // whole table. Only a stamp being read keeps its face in the address.
    if (!slug && cellOf(face).side === 'verso') return { kind: 'verso' };
    return { kind: 'face', face, slug };
  }
  if (path === 'abierta') return { kind: 'recto' };
  if (path === 'reverso') {
    const section = slug === 'mapa' || slug === 'archivo' ? slug : undefined;
    return section ? { kind: 'verso', section } : { kind: 'verso' };
  }
  if (path === 'mesa') return { kind: 'table' };
  if (path === 'cv') return { kind: 'cv' };
  if (path === 'pliego' && /^(A3|A2|A1|A0)$/.test(slug ?? '')) return { kind: 'spread', size: slug as SpreadSize };
  return { kind: 'packet' };
}

export function pathOf(route: Route): string {
  if (route.kind === 'face') return `/${route.face}${route.slug ? `/${encodeURIComponent(route.slug)}` : ''}`;
  if (route.kind === 'spread') return `/pliego/${route.size}`;
  if (route.kind === 'verso') return route.section ? `/reverso/${route.section}` : '/reverso';
  return { packet: '/', recto: '/abierta', cv: '/cv', table: '/mesa' }[route.kind];
}

/** An object brought close where you are: `?o=<kind>` on any route. The old
 *  `/mesa/<kind>` form still reads as the table with that object. */
export function readObject(raw: string): string | undefined {
  const [path, query = ''] = raw.replace(/^#?\/?/, '').split('?');
  const kind = new URLSearchParams(query).get('o') ?? (/^mesa\/([\w-]+)$/.exec(path)?.[1]);
  return kind && /^[\w-]+$/.test(kind) ? kind : undefined;
}

/** The canonical path, with the object close-up if there is one. */
export function locationOf(raw: string): string {
  const object = readObject(raw);
  return pathOf(readRoute(raw)) + (object ? `?o=${object}` : '');
}

export function configuration(route: Route): Configuration {
  if (route.kind === 'face') return focus(route.face);
  if (route.kind === 'spread') return spread(route.size);
  if (route.kind === 'cv') return focus('B1');
  if (route.kind === 'verso' || route.kind === 'table') return open('verso');
  if (route.kind === 'recto') return open('recto');
  return packet;
}

export function routeFace(route: Route): FaceId | undefined {
  if (route.kind === 'face') return route.face;
  if (route.kind === 'packet') return 'A1';
  if (route.kind === 'cv') return 'B1';
}

export function titleOf(face: FaceId, lang: Lang): string {
  if (cellOf(face).side === 'recto' && FACES[face].title[lang] === face) {
    return plateOf(face as Parameters<typeof plateOf>[0])?.title[lang] ?? face;
  }
  return FACES[face].title[lang];
}

export function faceLabel(face: FaceId, lang: Lang): string {
  const title = titleOf(face, lang);
  return title === face ? face : `${face} · ${title}`;
}

export const facePath = (face: FaceId, slug: string | null = null) => pathOf({ kind: 'face', face, slug });
