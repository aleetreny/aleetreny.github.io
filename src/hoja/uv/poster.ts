// Where the night crew painted on the landscape poster, and why.
//
// Positions are poster millimetres (1189 × 841) taken from the poster's own
// geometry (boxes, projections, the pinned cards), or found on the poster by
// what is printed there, so the marks follow the parent layout as it changes.
// A pinned card is found by its photograph; a card that is not pinned any
// more simply loses its joke.

import { bi, type Bi } from '../i18n';
import { imageSource } from '../content/model';
import { boxes, europeProjection, worldProjection } from '../poster/plateGeometry';
import { CALLOUTS, stampMarks } from '../poster/landscape';
import type { DoodleName } from './doodles';
import type { At, Hand, Piece, Ref, Target, Tone } from './kinds';

const at = (projection: typeof europeProjection, lon: number, lat: number): At => {
  const point = projection([lon, lat]);
  return point ? [Math.round(point[0]), Math.round(point[1])] : [0, 0];
};
const t = (sel: string, word?: string | Bi, nth?: number): Target =>
  ({ sel, ...(word === undefined ? {} : { word }), ...(nth === undefined ? {} : { nth }) });
const on = (target: Target, x = 0.5, y = 0.5, dx = 0, dy = 0): Ref => ({ on: target, x, y, dx, dy });

/** Málaga on the Europe map; the house sits out in the Atlantic, west of it. */
const MALAGA = at(europeProjection, -4.42, 36.72);
/** The southern ocean at the foot of the world map, below Africa. */
const SOUTH = at(worldProjection, 40, -50);
const COUNTRIES = new Set(stampMarks.map(({ stamp }) => stamp.code)).size;

/** A stamp's photograph, wherever its card is pinned. */
const cardPhoto = (n: number): Target | undefined => {
  const mark = stampMarks.find((m) => m.n === n);
  return mark ? t(`.hp-callout img[src="${imageSource(mark.stamp.assetUrl, 'small')}"]`) : undefined;
};

type CardJoke = {
  n: number;
  why: string;
  gags?: { doodle: DoodleName; spots: { x: number; y: number; s: number; rot?: number }[] }[];
  tag?: { text: Bi; x: number; y: number; size: number; font?: Hand; tone?: Tone; rot?: number; anchor?: 'start' | 'middle' | 'end' };
  doodle?: { doodle: DoodleName; x: number; y: number; w: number; rot?: number };
};

/** One joke per pinned card, measured on its photograph, as the original
 *  board did with every Polaroid. Spots are fractions of the photograph. */
const CARD_JOKES: readonly CardJoke[] = [
  { n: 1, why: '«Has visto eso bro?» over a Sardinian cove: yes, that.',
    doodle: { doodle: 'nessie', x: 0.3, y: 0.66, w: 26 },
    tag: { text: bi('sí, eso ↓', 'yes, that ↓'), x: 0.06, y: 0.5, size: 6, font: 'hand', tone: 'hot', rot: -6 } },
  { n: 9, why: '«Tranqui el avión está en buenas manos» in a cockpit: two pilot caps and no licence.',
    gags: [{ doodle: 'pilotCap', spots: [{ x: 0.28, y: 0.34, s: 0.44, rot: -6 }, { x: 0.64, y: 0.37, s: 0.42, rot: 5 }] }],
    tag: { text: bi('HORAS DE VUELO: 0', 'FLIGHT HOURS: 0'), x: 0.5, y: 0.95, size: 4.4, anchor: 'middle', tone: 'hot' } },
  { n: 11, why: '«La ciudad más bonita del mundo»: the crew is from Málaga.',
    gags: [{ doodle: 'halo3', spots: [{ x: 0.38, y: 0.42, s: 0.26 }, { x: 0.62, y: 0.4, s: 0.26 }] }],
    tag: { text: bi('(después de Málaga)', '(after Málaga)'), x: 0.5, y: 0.12, size: 6, font: 'hand', tone: 'hot', anchor: 'middle', rot: -4 } },
  { n: 13, why: '«Verde, verde, verde.»: under UV there is one more green.',
    gags: [{ doodle: 'pixelShades', spots: [{ x: 0.63, y: 0.43, s: 0.8, rot: -8 }] }],
    tag: { text: bi('+ verde lima', '+ lime green'), x: 0.05, y: 0.22, size: 6.4, font: 'hand', rot: -6 } },
  { n: 35, why: 'Iceland, «Qué barbaridad»: three vikings in a hire car.',
    gags: [{ doodle: 'viking', spots: [{ x: 0.25, y: 0.37, s: 0.4, rot: -6 }, { x: 0.5, y: 0.39, s: 0.4, rot: 4 }, { x: 0.82, y: 0.35, s: 0.42, rot: -3 }] }],
    tag: { text: bi('vikingos ×3', 'vikings ×3'), x: 0.5, y: 0.92, size: 6, font: 'hand', tone: 'hot', anchor: 'middle', rot: -4 } },
  { n: 36, why: '«Qué rico» in Cyprus: one halo, one pair of horns, as on the original board.',
    gags: [{ doodle: 'halo3', spots: [{ x: 0.42, y: 0.36, s: 0.34 }] }, { doodle: 'horns', spots: [{ x: 0.66, y: 0.44, s: 0.34 }] }] },
  { n: 39, why: '«Fanta», says the card, over three green cans.',
    gags: [{ doodle: 'partyHat', spots: [{ x: 0.28, y: 0.47, s: 0.6, rot: -12 }, { x: 0.55, y: 0.43, s: 0.6, rot: 4 }, { x: 0.82, y: 0.47, s: 0.6, rot: 12 }] }],
    tag: { text: bi('¿Fanta?\n¿seguro?', 'Fanta?\nsure?'), x: 0.5, y: 0.82, size: 6.4, font: 'hand', tone: 'hot', anchor: 'middle', rot: -6 } },
  { n: 58, why: '«Las luces verdes esas» in Lapland: that is not an aurora.',
    gags: [{ doodle: 'ufo', spots: [{ x: 0.42, y: 0.3, s: 0.9 }] }],
    tag: { text: bi('eso no es\nuna aurora', 'that’s no\naurora'), x: 0.5, y: 0.6, size: 5.6, font: 'hand', tone: 'hot', anchor: 'middle', rot: -5 } },
  { n: 59, why: '«Fría pero fría fría» in Bergen: a beanie and a rain cloud.',
    gags: [{ doodle: 'beanie', spots: [{ x: 0.7, y: 0.42, s: 0.75, rot: 8 }] }, { doodle: 'cloud', spots: [{ x: 0.25, y: 0.2, s: 0.32 }] }],
    tag: { text: bi('FRÍA ×3 ✓', 'COLD ×3 ✓'), x: 0.06, y: 0.92, size: 4.4, tone: 'ultra' } },
  { n: 15, why: 'Vilnius and Kaunas: hello in Lithuanian, and four pairs of shades.',
    gags: [{ doodle: 'pixelShades', spots: [{ x: 0.34, y: 0.33, s: 0.16 }, { x: 0.45, y: 0.37, s: 0.15 }, { x: 0.52, y: 0.36, s: 0.15 }, { x: 0.61, y: 0.33, s: 0.16 }] }],
    tag: { text: bi('Labas!', 'Labas!'), x: 0.06, y: 0.2, size: 7, font: 'tag', rot: -6 } },
];

function cardPieces(): Piece[] {
  return CARD_JOKES.flatMap((joke) => {
    const photo = cardPhoto(joke.n);
    if (!photo) return [];
    const pieces: Piece[] = [];
    joke.gags?.forEach((gag, i) =>
      pieces.push({ id: `p-card-${joke.n}-gag-${i}`, kind: 'gag', on: photo, soft: true, why: joke.why, ...gag }));
    if (joke.doodle) {
      const { doodle, x, y, w, rot } = joke.doodle;
      pieces.push({ id: `p-card-${joke.n}-doodle`, kind: 'doodle', doodle, at: on(photo, x, y), w, rot, soft: true, why: joke.why });
    }
    if (joke.tag) {
      const { text, x, y, size, font, tone, rot, anchor } = joke.tag;
      pieces.push({ id: `p-card-${joke.n}-tag`, kind: 'tag', at: on(photo, x, y), size, text, font, tone, rot, anchor, soft: true, why: joke.why });
    }
    return pieces;
  });
}

/** The pinned stamps in the order they were travelled, from home. */
const ROUTE: At[] = [MALAGA, ...[...CALLOUTS].sort((a, b) => a.n - b.n).flatMap(({ n }) => {
  const mark = stampMarks.find((m) => m.n === n);
  return mark?.europe ? [[Math.round(mark.europe.x), Math.round(mark.europe.y)] as At] : [];
})];

const film = (nth: number) => t('.hp-film li img', undefined, nth);

/** On the landscape poster, in its own millimetres (1189 × 841). */
export const POSTER_GRAFFITI: readonly Piece[] = [
  { id: 'p-route', kind: 'route', through: ROUTE, tone: 'ultra', soft: true,
    why: 'The pinned trips joined in the order they happened, starting from home.' },
  { id: 'p-salesman', kind: 'tag', at: [MALAGA[0] - 76, MALAGA[1] + 62], size: 5.4, anchor: 'middle', rot: -6, tone: 'ultra',
    text: bi('VIAJANTE: SUSPENSO', 'TRAVELLING SALESMAN: FAIL'),
    why: 'The route through the pinned trips is anything but the shortest: a statistician’s travelling-salesman joke.' },
  { id: 'p-home', kind: 'doodle', doodle: 'house', at: [MALAGA[0] - 76, MALAGA[1] - 6], w: 30, rot: -6,
    why: 'Málaga, where every trip starts and ends.' },
  { id: 'p-home-tag', kind: 'tag', at: [MALAGA[0] - 76, MALAGA[1] + 32], size: 18, anchor: 'middle', rot: -6, font: 'scrawl', text: bi('casa', 'home'),
    why: 'Home.' },
  { id: 'p-home-arrow', kind: 'arrow', from: [MALAGA[0] - 60, MALAGA[1] - 4], to: [MALAGA[0] - 6, MALAGA[1]], bend: -8,
    why: 'From the house to Málaga.' },
  { id: 'p-home-coords', kind: 'tag', at: [MALAGA[0] - 76, MALAGA[1] + 46], size: 6, anchor: 'middle', rot: -6,
    text: bi('36°43′N 4°25′W', '36°43′N 4°25′W'),
    why: 'Málaga’s coordinates, as the night crew would mark a bay.' },
  { id: 'p-count', kind: 'tag', at: [boxes.europe.x + 12, boxes.europe.y + boxes.europe.h - 10], size: 6, tone: 'ultra',
    text: bi(`${stampMarks.length} SELLOS · ${COUNTRIES} PAÍSES`, `${stampMarks.length} STAMPS · ${COUNTRIES} COUNTRIES`),
    why: 'The crew counts the stamps and the countries they cover.' },
  ...cardPieces(),
  { id: 'p-best', kind: 'tag', at: on(t('.hp-title h1', bi('demás', 'rest')), 1, 0, 0, -3), anchor: 'end', size: 11, rot: -6, font: 'hand', tone: 'hot',
    text: bi('(lo mejor)', '(the best)'),
    why: 'The title says “Lo demás”, the rest; the crew has another word for it.' },
  { id: 'p-alone', kind: 'under', on: t('.hp-lede', bi('solo con esto', 'from these alone')), wave: true,
    why: '“puedes llegar a conocer muy bien a una persona solo con esto”.' },
  { id: 'p-coffee', kind: 'tag', at: on(t('.hp-lede', bi('solo con esto', 'from these alone')), 0, 1, -40, 13), size: 9, rot: -4, font: 'hand',
    text: bi('o con un café (D4)', 'or over a coffee (D4)'),
    why: 'The coffee offered on D4.' },
  { id: 'p-explore', kind: 'tag', at: on(t('.hp-world-open span'), 0, 0.5, -6, 2), size: 8, anchor: 'end', rot: -4, font: 'hand',
    text: bi('pulsa, no muerde →', 'go on, it won’t bite →'),
    why: 'The world map opens large.' },
  { id: 'p-togo', kind: 'tag', at: [boxes.world.x + 178, boxes.world.y + boxes.world.h + 20], size: 11, rot: -6, font: 'scrawl', text: bi('faltan', 'to go:'),
    why: 'Countries left of the 195, under the world map.' },
  { id: 'p-togo-n', kind: 'tag', at: [boxes.world.x + 222, boxes.world.y + boxes.world.h + 24], size: 22, rot: -6, font: 'spray', drip: true,
    text: bi(String(195 - COUNTRIES), String(195 - COUNTRIES)),
    why: '195 countries minus the ones stamped.' },
  { id: 'p-penguin', kind: 'doodle', doodle: 'penguin', at: [SOUTH[0] - 24, SOUTH[1] - 2], w: 20,
    why: 'Antarctica, the one continent without a stamp (and not even on the map).' },
  { id: 'p-penguin-tag', kind: 'tag', at: [SOUTH[0] - 8, SOUTH[1] + 6], size: 14, rot: -4, font: 'hand', text: bi('¿la Antártida?', 'Antarctica?'),
    why: 'An invitation.' },
  { id: 'p-next', kind: 'tag', at: on(t('.hp-index h2'), 1, 0.5, 10, 2), size: 9, rot: -4, font: 'hand', tone: 'hot',
    text: bi('¿el 61? ¿contigo?', 'no. 61? with you?'),
    why: 'Sixty in order, and room for the next one.' },
  { id: 'p-spoiler', kind: 'tag', at: on(t('.hp-film h2 code'), 1, 0.5, 8, 2), size: 8, rot: -3, font: 'hand',
    text: bi('(spoiler: acaba en Abu Dabi)', '(spoiler: it ends in Abu Dhabi)'),
    why: 'The film’s last frame is stamp 60, Abu Dhabi.' },
  { id: 'p-action', kind: 'doodle', doodle: 'clapper', at: on(film(0), 0.8, 0.25), w: 9, rot: -8, soft: true,
    why: 'The film’s first frame.' },
  { id: 'p-heat', kind: 'tag', at: on(film(stampMarks.length - 1), 0.5, 0.62), size: 8, anchor: 'middle', rot: -6, soft: true, font: 'hand', tone: 'hot',
    text: bi('45 °C', '45 °C'),
    why: 'Abu Dhabi, the last frame of the film: hot.' },
  { id: 'p-sign', kind: 'tag', at: [1160, 830], size: 22, anchor: 'end', font: 'sign', drip: true, text: bi('A·T', 'A·T'),
    why: 'The author’s tag on the poster.' },
];
