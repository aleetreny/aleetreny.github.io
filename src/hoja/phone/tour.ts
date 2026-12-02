import { RECTO_PLATES } from '../content/imposition';
import { bi, type Bi } from '../i18n';
import { cellOf, type RectoFaceId } from '../sheet/ids';
import type { Route, VersoSection } from '../shell/routeCore';

export type PhoneRectoStop = {
  id: string;
  group: 'recto';
  face: RectoFaceId;
  code: RectoFaceId;
  path: string;
  title: Bi;
};

export type PhoneVersoStop = {
  id: string;
  group: 'verso';
  section?: VersoSection;
  code: 'R1' | 'R2';
  path: string;
  title: Bi;
};

export type PhoneStop = PhoneRectoStop | PhoneVersoStop;

/** The 16 front faces in the order a reader on a phone should meet them.
 *  The sheet's unfolding order puts the scholarships third; on a phone there
 *  is no paper to unfold, so the tour leads with the CV's core (work, studies,
 *  research, projects, lab), then the results (competitions, scholarships,
 *  the company), then mobility and languages, and the personal side last. */
export const PHONE_FACE_ORDER: readonly RectoFaceId[] = [
  'A1', 'B1', 'B2', 'C1', 'D1', 'D2', 'C2', 'A3',
  'A2', 'B3', 'D3', 'A4', 'C3', 'B4', 'C4', 'D4',
];

export const PHONE_RECTO_STOPS: readonly PhoneRectoStop[] = PHONE_FACE_ORDER.map((face) => RECTO_PLATES.find((plate) => plate.face === face)!).map((plate) => ({
  id: plate.face,
  group: 'recto',
  face: plate.face,
  code: plate.face,
  path: plate.face === 'A1' ? '/' : `/${plate.face}`,
  title: plate.title,
}));

/** The back «Lo demás», distilled into two fixed mobile screens:
 *  R1 (lede + 6-photo contact sheet) and R2 (world map). */
export const PHONE_VERSO_STOPS: readonly PhoneVersoStop[] = [
  {
    id: 'verso-postales',
    group: 'verso',
    section: undefined,
    code: 'R1',
    path: '/reverso',
    title: bi('Lo demás', 'The rest'),
  },
  {
    id: 'verso-mapa',
    group: 'verso',
    section: 'mapa',
    code: 'R2',
    path: '/reverso/mapa',
    title: bi('El mundo', 'The world'),
  },
];

export const PHONE_TOUR: readonly PhoneStop[] = [...PHONE_RECTO_STOPS, ...PHONE_VERSO_STOPS];

const SPREAD_FACE = { A3: 'B1', A2: 'B2', A1: 'C1', A0: 'A3' } as const;

export function versoStopIndex(section?: VersoSection): number {
  const base = PHONE_RECTO_STOPS.length;
  return section === 'mapa' ? base + 1 : base;
}

/** Resolve any app route to its stop index in PHONE_TOUR (0..17).
 *  `fallbackVerso` keeps the visitor on whichever back screen they opened a stamp from.
 *  `fallbackIndex` keeps the underlying stop while the CV dialog is open. */
export function phoneStopIndex(
  route: Route,
  options: { fallbackIndex?: number; fallbackVerso?: VersoSection } = {},
): number {
  if (route.kind === 'packet' || route.kind === 'recto') return 0;
  if (route.kind === 'cv') return options.fallbackIndex ?? 0;
  if (route.kind === 'table') return versoStopIndex();
  if (route.kind === 'verso') return versoStopIndex(route.section);
  if (route.kind === 'spread') {
    const target = SPREAD_FACE[route.size];
    return Math.max(0, PHONE_TOUR.findIndex((stop) => stop.group === 'recto' && stop.face === target));
  }
  if (route.kind !== 'face') return 0;
  if (cellOf(route.face).side === 'verso') return versoStopIndex(options.fallbackVerso);
  const found = PHONE_TOUR.findIndex((stop) => stop.group === 'recto' && stop.face === route.face);
  return found >= 0 ? found : 0;
}

export function phoneStep(index: number, delta: 1 | -1): PhoneStop | undefined {
  const next = index + delta;
  return next >= 0 && next < PHONE_TOUR.length ? PHONE_TOUR[next] : undefined;
}
