// The imposition: what is printed on which face of the recto.
//
// The sheet folds A0 → A1 → A2 → A3 → A4 with every fold going *under*, so the
// packet's outer faces are A1 (front) and B1 (back), and unfolding reveals
// faces in this order:
//
//   A4  A1                      the cover
//   A3  A1 B1                   + how to read the sheet
//   A2  A1 B1 / A2 B2           + scholarships, work
//   A1  rows 1–2                + studies, research, lab, projects
//   A0  rows 1–4                + everything else
//
// So the more you unfold, the more detail you get: the order below is the
// order of importance, and the fold is the zoom. The verso (E1–H4) is a single
// A0 poster, owned by src/hoja/poster.
//
// Card ids and group ids are those of the production snapshot (content/snapshot) (board.cards,
// board.groups) and the tour stops those of board.tour; nothing is copied.

import type { Bi } from '../i18n';
import type { RectoFaceId } from '../sheet/ids';

export type PlateKind = 'cover' | 'guide' | 'scholarships' | 'section' | 'spotlight' | 'languages' | 'podcast' | 'contact';

export type Plate = {
  face: RectoFaceId;
  kind: PlateKind;
  /** Running head. */
  title: Bi;
  /** board.groups id whose entries are listed and readable here. */
  group?: string;
  /** board.cards ids whose content is printed here. */
  cards: string[];
  /** board.tour stop ids that land on this face. */
  tour: string[];
};

const MOBILITY_CARD = '9ab9f373-b73a-4d50-824d-06a90005c5fc';
const SPOTIFY_CARD = 'c8b59d16-b101-4d16-b029-3a938ed771ef';

export const RECTO_PLATES: Plate[] = [
  { face: 'A1', kind: 'cover', title: { es: 'Portada', en: 'Cover' }, cards: ['hero'], tour: ['stop-1'] },
  { face: 'B1', kind: 'guide', title: { es: 'Cómo leer esta hoja', en: 'How to read this sheet' }, cards: [], tour: [] },
  {
    face: 'A2', kind: 'scholarships', title: { es: 'Becas', en: 'Scholarships' },
    cards: ['kareema-scholarship', 'telefonica-scholarship'], tour: ['stop-scholarships'],
  },
  { face: 'B2', kind: 'section', title: { es: 'Trabajo', en: 'Work' }, group: 'work', cards: ['work'], tour: ['stop-2'] },
  { face: 'C1', kind: 'section', title: { es: 'Estudios', en: 'Studies' }, group: 'edu', cards: ['edu'], tour: ['stop-3'] },
  {
    face: 'D1', kind: 'section', title: { es: 'Investigación', en: 'Research' },
    group: 'research', cards: ['research'], tour: ['stop-research'],
  },
  { face: 'C2', kind: 'section', title: { es: 'Laboratorio', en: 'Lab bench' }, group: 'lab', cards: ['lab'], tour: ['stop-4'] },
  { face: 'D2', kind: 'section', title: { es: 'Proyectos', en: 'Projects' }, group: 'repos', cards: ['repos'], tour: ['stop-5'] },
  { face: 'A3', kind: 'section', title: { es: 'Competiciones', en: 'Competitions' }, group: 'hack', cards: ['hack'], tour: ['stop-6'] },
  { face: 'B3', kind: 'spotlight', title: { es: 'Emprendimiento', en: 'Entrepreneurship' }, cards: ['diary'], tour: ['stop-7'] },
  { face: 'C3', kind: 'section', title: { es: 'Voluntariado', en: 'Volunteering' }, group: 'vol', cards: ['vol'], tour: ['stop-8'] },
  {
    face: 'D3', kind: 'section', title: { es: 'Movilidad', en: 'Mobility' },
    group: 'experiencias-internacionales', cards: [MOBILITY_CARD], tour: ['stop-9'],
  },
  { face: 'A4', kind: 'languages', title: { es: 'Idiomas', en: 'Languages' }, cards: ['langs'], tour: ['stop-10'] },
  { face: 'B4', kind: 'section', title: { es: 'Fuera del CV', en: 'Off the CV' }, group: 'random', cards: ['random'], tour: ['stop-11'] },
  { face: 'C4', kind: 'podcast', title: { es: 'Podcast', en: 'Podcast' }, cards: ['pod', SPOTIFY_CARD], tour: ['stop-12'] },
  { face: 'D4', kind: 'contact', title: { es: 'Contacto', en: 'Contact' }, group: 'contact', cards: ['contact'], tour: ['stop-13'] },
];

export function plateOf(face: RectoFaceId): Plate | undefined {
  return RECTO_PLATES.find((plate) => plate.face === face);
}

export function faceOfTourStop(stopId: string): RectoFaceId | undefined {
  return RECTO_PLATES.find((plate) => plate.tour.includes(stopId))?.face;
}

export function faceOfGroup(groupId: string): RectoFaceId | undefined {
  return RECTO_PLATES.find((plate) => plate.group === groupId)?.face;
}
