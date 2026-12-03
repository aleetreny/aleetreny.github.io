// Where the night crew painted on the landscape poster, and why.
//
// Positions are poster millimetres (1189 × 841) taken from the poster's own
// geometry (boxes, projections, the pinned cards), or found on the poster by
// what is printed there, so the marks follow the parent layout as it changes.
// A pinned card is found by its photograph; a card that is not pinned any
// more simply loses its joke.

import { bi, type Bi } from '../i18n';
import { boxes, europeProjection } from '../poster/plateGeometry';
import { COUNTRY_COUNT, stampMarks } from '../poster/landscape';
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
const COUNTRIES = COUNTRY_COUNT;

/** A stamp's photograph, wherever its card is pinned. */
const cardPhoto = (n: number): Target | undefined =>
  stampMarks.some((m) => m.n === n) ? t(`.hp-callout[data-stamp-n="${n}"] img`) : undefined;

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
  { n: 1, why: '«Has visto eso bro?» over a Sardinian cove: Nessie in the water.',
    doodle: { doodle: 'nessie', x: 0.34, y: 0.72, w: 22 },
    tag: { text: bi('ahí está, bro ↓', 'right there, bro ↓'), x: 0.06, y: 0.28, size: 5.2, font: 'hand', tone: 'hot', rot: -4 } },
  { n: 27, why: 'Five lads posing in front of the Royal Palace on the Dam; the note only remembers «Red Lion».',
    tag: { text: bi('MUSEOS VISITADOS: 0', 'MUSEUMS VISITED: 0'), x: 0.5, y: 0.88, size: 4.2, anchor: 'middle', tone: 'hot' } },
  { n: 25, why: '«Lloeve» in Brussels: the whole group sealed in rain hoods, not one face in the shot.',
    gags: [{ doodle: 'cloud', spots: [{ x: 0.78, y: 0.16, s: 0.3 }] }],
    tag: { text: bi('bolsas de basura con patas', 'bin bags with legs'), x: 0.5, y: 0.9, size: 4.6, font: 'hand', tone: 'hot', anchor: 'middle', rot: -3 } },
  { n: 13, why: '«Verde, verde, verde.»: okay, message received.',
    gags: [{ doodle: 'pixelShades', spots: [{ x: 0.63, y: 0.43, s: 0.72, rot: -8 }] }],
    tag: { text: bi('captado, es verde', 'got it, it’s green'), x: 0.06, y: 0.24, size: 5.2, font: 'hand', rot: -4 } },
  { n: 35, why: 'Iceland, «Qué barbaridad»: three tourists playing viking in a hire car.',
    gags: [{ doodle: 'viking', spots: [{ x: 0.25, y: 0.39, s: 0.38, rot: -6 }, { x: 0.5, y: 0.4, s: 0.38, rot: 4 }, { x: 0.82, y: 0.37, s: 0.38, rot: -3 }] }],
    tag: { text: bi('turistas ×3', 'tourists ×3'), x: 0.5, y: 0.88, size: 5.6, font: 'hand', tone: 'hot', anchor: 'middle', rot: -3 } },
  { n: 36, why: '«Qué rico» in Cyprus: one halo, one pair of horns, as on the original board.',
    gags: [{ doodle: 'halo3', spots: [{ x: 0.42, y: 0.38, s: 0.32 }] }, { doodle: 'horns', spots: [{ x: 0.66, y: 0.45, s: 0.32 }] }] },
  { n: 58, why: '«Las luces verdes esas» in Lapland: definitely not an aurora.',
    gags: [{ doodle: 'ufo', spots: [{ x: 0.42, y: 0.46, s: 0.58 }] }],
    tag: { text: bi('aurora rara', 'weird aurora'), x: 0.5, y: 0.86, size: 5.2, font: 'hand', tone: 'hot', anchor: 'middle', rot: -4 } },
  { n: 59, why: '«Fría pero fría fría» in Bergen: a beanie, a rain cloud and his face says it all.',
    gags: [{ doodle: 'beanie', spots: [{ x: 0.7, y: 0.44, s: 0.66, rot: 8 }] }, { doodle: 'cloud', spots: [{ x: 0.25, y: 0.24, s: 0.3 }] }],
    tag: { text: bi('SE NOTA EN LA CARA', 'YEAH, WE CAN TELL'), x: 0.06, y: 0.88, size: 3.8, tone: 'ultra' } },
  { n: 15, why: 'Vilnius and Kaunas: the entire caption is one castle emoji.',
    gags: [{ doodle: 'pixelShades', spots: [{ x: 0.34, y: 0.33, s: 0.16 }, { x: 0.45, y: 0.37, s: 0.15 }, { x: 0.52, y: 0.36, s: 0.15 }, { x: 0.61, y: 0.33, s: 0.16 }] }],
    tag: { text: bi('cero palabras, solo 🏰', 'zero words, just 🏰'), x: 0.06, y: 0.22, size: 4.8, font: 'hand', rot: -3 } },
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

const film = (nth: number) => t('.hp-film li img', undefined, nth);

/** On the landscape poster, in its own millimetres (1189 × 841). */
export const POSTER_GRAFFITI: readonly Piece[] = [
  { id: 'p-home', kind: 'doodle', doodle: 'house', at: [MALAGA[0] - 76, MALAGA[1] - 8], w: 28, rot: -6,
    why: 'Málaga, where every trip starts and ends.' },
  { id: 'p-home-tag', kind: 'tag', at: [MALAGA[0] - 76, MALAGA[1] + 24], size: 15, anchor: 'middle', rot: -5, font: 'scrawl', text: bi('casa', 'home'),
    why: 'Home.' },
  { id: 'p-home-arrow', kind: 'arrow', from: [MALAGA[0] - 60, MALAGA[1] - 4], to: [MALAGA[0] - 6, MALAGA[1]], bend: -8,
    why: 'From the house to Málaga.' },
  { id: 'p-home-coords', kind: 'tag', at: [MALAGA[0] - 76, MALAGA[1] + 42], size: 5.5, anchor: 'middle', rot: -4,
    text: bi('36°43′N 4°25′W', '36°43′N 4°25′W'),
    why: 'Málaga’s coordinates, as the night crew would mark a bay.' },
  { id: 'p-count', kind: 'tag', at: [boxes.europe.x + 12, boxes.europe.y + boxes.europe.h - 10], size: 6, tone: 'ultra',
    text: bi(`${stampMarks.length} SELLOS · ${COUNTRIES} PAÍSES`, `${stampMarks.length} STAMPS · ${COUNTRIES} COUNTRIES`),
    why: 'The crew counts the stamps and the countries they cover.' },
  ...cardPieces(),
  { id: 'p-best', kind: 'tag', at: [boxes.title.x + boxes.title.w - 4, 13], anchor: 'end', size: 7.0, rot: -1, font: 'hand', tone: 'hot',
    text: bi('(cero productividad)', '(zero productivity)'),
    why: 'The title says “Lo demás”, the rest: the bit with zero career value.' },
  { id: 'p-alone', kind: 'under', on: t('.hp-lede', bi('cualquier máscara', 'any mask')), wave: true,
    why: '“aleja cualquier máscara”: underlined for the roast right below it.' },
  { id: 'p-coffee', kind: 'tag', at: on(t('.hp-lede'), 1, 1, -2, 12), anchor: 'end', size: 7.5, rot: -2, font: 'hand',
    text: bi('sin máscara, pero posando', 'no mask, still posing'),
    why: 'Claims travel strips away any mask — in sixty posed photographs.' },
  { id: 'p-togo', kind: 'tag', at: [boxes.world.x + 142, boxes.world.y + boxes.world.h + 18], anchor: 'end', size: 9, rot: -3, font: 'scrawl',
    text: bi('le faltan', 'still missing'),
    why: 'Countries left of the 195, in the gap below the world map.' },
  { id: 'p-togo-n', kind: 'tag', at: [boxes.world.x + 152, boxes.world.y + boxes.world.h + 20], size: 14, rot: -4, font: 'spray',
    text: bi(String(195 - COUNTRIES), String(195 - COUNTRIES)),
    why: '195 countries minus the ones stamped.' },
  { id: 'p-penguin', kind: 'doodle', doodle: 'penguin', at: [boxes.world.x + 128, boxes.world.y + boxes.world.h - 14], w: 15, soft: true,
    why: 'Antarctica, the one continent without a stamp (and not even on the map).' },
  { id: 'p-penguin-tag', kind: 'tag', at: [boxes.world.x + 141, boxes.world.y + boxes.world.h - 10], size: 8.5, rot: -2, font: 'hand', soft: true,
    text: bi('Antártida: 0', 'Antarctica: 0'),
    why: 'Zero stamps in the southern ocean, clear of both South America and the explore button.' },
  { id: 'p-next', kind: 'tag', at: on(t('.hp-index h2'), 1, 0.5, -2, 2), anchor: 'end', size: 7.5, rot: -2, font: 'hand', tone: 'hot',
    text: bi('jurado: él solito', 'jury of one'),
    why: 'A country tier list judged by one lad from Málaga, with zero conflicts of interest.' },
  { id: 'p-tier-d', kind: 'tag', at: on(t('.hp-tiers [data-tier="D"] h3 span'), 1, 0.5, -1, 0.5), anchor: 'end', size: 6.2, rot: -3, font: 'hand', tone: 'ultra',
    text: bi('embajadas, no llaméis', 'embassies: don’t call'),
    why: 'Six countries in “Ni regalado”, published on a public CV.' },
  { id: 'p-spoiler', kind: 'tag', at: on(t('.hp-film h2 span'), 1, 0.5, 8, 2), size: 7.5, rot: -2, font: 'hand',
    text: bi('todo por no parar quieto', 'allergic to staying home'),
    why: 'Sixty travel photos in a filmstrip: he never sits still.' },
  { id: 'p-action', kind: 'doodle', doodle: 'clapper', at: on(film(0), 0.8, 0.25), w: 9, rot: -8, soft: true,
    why: 'The film’s first frame.' },
  { id: 'p-heat', kind: 'tag', at: on(film(stampMarks.length - 1), 0.5, 0.58), size: 6.5, anchor: 'middle', rot: -6, soft: true, font: 'hand', tone: 'hot',
    text: bi('calorazo', 'melting'),
    why: 'Abu Dhabi, stamp 60: “Express, qué calor”.' },
  { id: 'p-sign', kind: 'tag', at: [1158, 816], size: 15, anchor: 'end', font: 'sign', drip: true, text: bi('A·T', 'A·T'),
    why: 'The author’s tag on the poster.' },
];
