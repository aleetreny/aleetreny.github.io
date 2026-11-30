import { snapshotSettings } from '../content/snapshot';
import { faceOfTourStop, plateOf } from '../content/imposition';
import { FACES } from '../faces/registry';
import { focus, open, packet, spread, type Configuration, type SpreadSize } from '../engine';
import type { Bi, Lang } from '../i18n';
import { cellOf, isFaceId, type FaceId } from '../sheet/ids';

type TourFixture = {
  stops: { id: string; label: Bi }[];
  bar: { backLabel: Bi; nextLabel: Bi; finishLabel: Bi; skipLabel: Bi };
};

const tour = snapshotSettings['board.tour'] as TourFixture;
const language = snapshotSettings['site.i18n'] as { primary: Lang; languages: { code: string; label: string }[] };

export const TOUR = tour.stops.flatMap((stop) => {
  const face = faceOfTourStop(stop.id);
  return face ? [{ ...stop, face }] : [];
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

export type Route =
  | { kind: 'packet' | 'recto' | 'verso' | 'cv' }
  | { kind: 'table'; object?: string }
  | { kind: 'face'; face: FaceId; slug: string | null }
  | { kind: 'spread'; size: SpreadSize };

export function readRoute(raw: string): Route {
  const [path, entry] = raw.replace(/^#?\/?/, '').split('?')[0].split('/');
  const slug = (() => {
    if (!entry) return null;
    try { return decodeURIComponent(entry); } catch { return null; }
  })();
  if (isFaceId(path.toUpperCase())) return { kind: 'face', face: path.toUpperCase() as FaceId, slug };
  if (path === 'abierta') return { kind: 'recto' };
  if (path === 'reverso') return { kind: 'verso' };
  if (path === 'mesa') return slug && /^[\w-]+$/.test(slug) ? { kind: 'table', object: slug } : { kind: 'table' };
  if (path === 'cv') return { kind: 'cv' };
  if (path === 'pliego' && /^(A3|A2|A1|A0)$/.test(slug ?? '')) return { kind: 'spread', size: slug as SpreadSize };
  return { kind: 'packet' };
}

export function pathOf(route: Route): string {
  if (route.kind === 'face') return `/${route.face}${route.slug ? `/${encodeURIComponent(route.slug)}` : ''}`;
  if (route.kind === 'spread') return `/pliego/${route.size}`;
  if (route.kind === 'table') return route.object ? `/mesa/${route.object}` : '/mesa';
  return { packet: '/', recto: '/abierta', verso: '/reverso', cv: '/cv' }[route.kind];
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
