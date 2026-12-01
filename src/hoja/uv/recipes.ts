// Where the night crew painted, and why.
//
// Every mark answers something printed next to it: a line of the page, the
// object lying beside it, or a joke another page sets up (the fruit thread
// runs B2 → B3 → A4, Douglas Adams runs B4 → C4 → the calculator). Positions
// are millimetres on the A4 face (210 × 297) or on the landscape poster
// (1189 × 841), and were placed in the white space of the printed layout:
// the strip right of each page head, the gutters between blocks, the band
// above the running foot and the bottom margin. `soft` marks are allowed to
// sit over a photograph or ring a figure; nothing else touches the print.

import { bi, type Bi } from '../i18n';
import type { RectoFaceId } from '../sheet/ids';
import { boxes, europeProjection, worldProjection } from '../poster/plateGeometry';
import { CALLOUTS } from '../poster/landscape';
import { GREETINGS } from '../objects/splitflap/greetings';
import type { DoodleName } from './doodles';

export type At = readonly [number, number];
export type Tone = 'lime' | 'ultra' | 'hot';
/** Several people wrote on this sheet, with several tools:
 *  hand    a quick pen note (Caveat),
 *  scrawl  a fat, scruffy marker (Covered By Your Grace),
 *  spray   a sprayed throw-up (Rubik Spray Paint),
 *  tag     a signature (Sedgwick Ave Display),
 *  stencil the night crew's engineering marks, as on the original board (JetBrains Mono). */
export type Hand = 'hand' | 'scrawl' | 'spray' | 'tag' | 'stencil';

type Base = {
  id: string;
  /** What the mark refers to. Every graffiti has a reason to be where it is. */
  why: string;
  rot?: number;
  tone?: Tone;
  /** May overlap a photograph or ring a printed figure on purpose. */
  soft?: boolean;
};
export type TagPiece = Base & {
  kind: 'tag'; at: At; size: number; text: Bi;
  font?: Hand; anchor?: 'start' | 'middle' | 'end'; drip?: boolean;
};
export type DoodlePiece = Base & { kind: 'doodle'; at: At; w: number; doodle: DoodleName };
export type ArrowPiece = Base & { kind: 'arrow'; from: At; to: At; bend?: number; dash?: boolean; head?: boolean };
export type RingPiece = Base & { kind: 'ring'; at: At; rx: number; ry: number };
export type Piece = TagPiece | DoodlePiece | ArrowPiece | RingPiece;

/** Where a face's invisible-ink note (board marginalia) is written. */
export type NoteSpot = { x: number; y: number; w: number; rot: number; size: number; font: Hand };

/** The faces the board's marginalia are written on, in marginalia order. */
export const NOTE_FACES: readonly RectoFaceId[] = ['B2', 'C1', 'C3', 'A4', 'D3', 'C4'];

export const NOTE_SPOTS: Partial<Record<RectoFaceId, NoteSpot>> = {
  B2: { x: 112, y: 30, w: 84, rot: 3, size: 7.4, font: 'hand' },
  C1: { x: 108, y: 28, w: 88, rot: 2, size: 6.4, font: 'scrawl' },
  C3: { x: 112, y: 30, w: 84, rot: -3, size: 7.6, font: 'hand' },
  A4: { x: 140, y: 29, w: 44, rot: 4, size: 6.8, font: 'scrawl' },
  D3: { x: 116, y: 32, w: 80, rot: 3, size: 8, font: 'tag' },
  C4: { x: 92, y: 40, w: 104, rot: -6, size: 12, font: 'spray' },
};

export const FACE_GRAFFITI: Record<RectoFaceId, readonly Piece[]> = {
  A1: [
    { id: 'a1-halo', kind: 'doodle', doodle: 'halo', at: [42, 37], w: 30, rot: -9, soft: true,
      why: 'A crooked halo over the name on the cover.' },
    { id: 'a1-switch', kind: 'tag', at: [13, 127.5], size: 4.6, font: 'hand', text: bi('← me encendiste', '← you switched me on'),
      why: 'Points off the page at the UV switch lying left of the cover.' },
    { id: 'a1-switch-arrow', kind: 'arrow', from: [11, 120], to: [1, 113], bend: -3,
      why: 'Arrow to the UV switch.' },
    { id: 'a1-press', kind: 'tag', at: [204, 141], size: 5, anchor: 'end', font: 'scrawl', text: bi(`hola ×${GREETINGS.length} →`, `hello ×${GREETINGS.length} →`),
      why: 'Points at the split-flap board right of the cover, which says hello in every language it can spell.' },
    { id: 'a1-press-arrow', kind: 'arrow', from: [184, 132], to: [209, 124], bend: -4,
      why: 'Arrow to the do-not-press button.' },
    { id: 'a1-here', kind: 'tag', at: [12, 153], size: 4.6, font: 'hand', tone: 'hot', text: bi('estás aquí ↓', 'you are here ↓'),
      why: 'The fold diagram: the visitor is on A1.' },
    { id: 'a1-here-ring', kind: 'ring', at: [49, 170], rx: 24, ry: 12, rot: -3, soft: true,
      why: 'Rings the A1 cell of the fold diagram.' },
    { id: 'a1-sign', kind: 'tag', at: [198, 291], size: 8, anchor: 'end', font: 'tag', drip: true, text: bi('A·T', 'A·T'),
      why: 'The author tags his own cover, as on the original board.' },
    { id: 'a1-sun', kind: 'doodle', doodle: 'sun', at: [121, 140], w: 9,
      why: '"de Málaga": the sun is part of the deal.' },
    { id: 'a1-sun-tag', kind: 'tag', at: [128, 143], size: 4.2, font: 'hand', text: bi('320 días de sol', '320 sunny days'),
      why: 'Málaga’s famous count of sunny days a year.' },
    { id: 'a1-m2', kind: 'tag', at: [150, 152], size: 3.5, font: 'stencil', text: bi('841 × 1189 = 1 m²', '841 × 1189 = 1 m²'),
      why: 'The night crew checks the diagram’s dimensions: an A0 is one square metre.' },
  ],
  B1: [
    { id: 'b1-eye', kind: 'doodle', doodle: 'eye', at: [183, 37], w: 15, rot: 6,
      why: 'The page promises transparency: under UV you can see through it.' },
    { id: 'b1-clear', kind: 'tag', at: [198, 50], size: 3.6, anchor: 'end', rot: -3, font: 'hand', tone: 'hot', text: bi('100% transparente', '100% transparent'),
      why: 'Answers "aquí prima la transparencia :)".' },
    { id: 'b1-done-check', kind: 'doodle', doodle: 'check', at: [72, 248], w: 10, rot: -6,
      why: 'Ticks item 05, "switch on the UV light": the visitor just did.' },
    { id: 'b1-done', kind: 'tag', at: [79, 251.5], size: 3.8, rot: -4, font: 'hand', text: bi('¡hecho!', 'done!'),
      why: 'Done.' },
    { id: 'b1-key-next', kind: 'tag', at: [74, 127], size: 3.5, font: 'stencil', text: bi('[→] [espacio]', '[→] [space]'),
      why: 'Item 01, "each → unfolds it": the arrow and space keys do the same.' },
    { id: 'b1-key-table', kind: 'tag', at: [67, 188], size: 3.5, font: 'stencil', text: bi('[0] = mesa', '[0] = table'),
      why: 'Item 03, the objects: key 0 goes straight to the table.' },
    { id: 'b1-key-turn', kind: 'tag', at: [150, 188], size: 3.5, font: 'stencil', text: bi('[F]', '[F]'),
      why: 'Item 04, "turn it over": key F turns the sheet.' },
    { id: 'b1-key-cv', kind: 'tag', at: [165, 249], size: 3.5, font: 'stencil', text: bi('[C]', '[C]'),
      why: 'Item 06, the CV: key C opens it.' },
  ],
  C1: [
    { id: 'c1-caps-1', kind: 'doodle', doodle: 'gradcap', at: [124, 200], w: 13, rot: -22, soft: true,
      why: 'Caps thrown in the air over the "Graduados!!!!" photograph.' },
    { id: 'c1-caps-2', kind: 'doodle', doodle: 'gradcap', at: [152, 196], w: 10, rot: 16, soft: true,
      why: 'Second cap.' },
    { id: 'c1-caps-3', kind: 'doodle', doodle: 'gradcap', at: [184, 201], w: 12, rot: -9, soft: true,
      why: 'Third cap.' },
    { id: 'c1-next', kind: 'tag', at: [198, 75], size: 4.6, anchor: 'end', rot: -3, font: 'hand', text: bi('¿y en 2028? →', 'and in 2028? →'),
      why: 'The timeline stops at Sep 2027.' },
    { id: 'c1-london', kind: 'tag', at: [198, 186], size: 4.6, anchor: 'end', rot: -4, font: 'scrawl', tone: 'ultra', text: bi('London calling', 'London calling'),
      why: 'The UCL master’s is in London.' },
  ],
  D1: [
    { id: 'd1-loss', kind: 'doodle', doodle: 'loss', at: [150, 42], w: 40,
      why: 'A loss landscape with a ball: AdamW cares where the trap is, SGD does not.' },
    { id: 'd1-sgd', kind: 'tag', at: [198, 66], size: 4.8, anchor: 'end', rot: -3, font: 'scrawl', text: bi('SGD: me da igual', 'SGD: whatever'),
      why: 'Paper [1], "A SGD le da igual".' },
    { id: 'd1-galaxy', kind: 'doodle', doodle: 'galaxy', at: [96, 68], w: 16, rot: 180,
      why: 'Paper [2]: a galaxy turned upside down is still the same galaxy.' },
    { id: 'd1-galaxy-tag', kind: 'tag', at: [107, 76], size: 4.4, rot: -2, font: 'hand', tone: 'ultra', text: bi('¿la misma?', 'same one?'),
      why: 'The network was not always sure.' },
  ],
  A2: [
    { id: 'a2-coin', kind: 'doodle', doodle: 'coinWings', at: [176, 44], w: 26, rot: -8,
      why: 'Scholarship money with wings: it flew to a master’s abroad.' },
    { id: 'a2-thanks', kind: 'tag', at: [118, 70], size: 6, rot: -5, drip: true, font: 'spray', text: bi('¡gracias!', 'thank you!'),
      why: 'Thanks to Fundación Kareema and Fundación Telefónica.' },
    { id: 'a2-ring', kind: 'ring', at: [183, 86], rx: 21, ry: 8, rot: -2, soft: true,
      why: 'Rings the 125.000 € total.' },
    { id: 'a2-one-of-three', kind: 'tag', at: [40, 239], size: 5, rot: -4, soft: true, font: 'hand', text: bi('1 de 3 ✓', '1 of 3 ✓'),
      why: 'Kareema gives three a year "and one ended up here".' },
    { id: 'a2-one-of-fifty', kind: 'tag', at: [126, 239], size: 5, rot: 3, soft: true, font: 'hand', tone: 'ultra', text: bi('1 de 50 ✓', '1 of 50 ✓'),
      why: 'Telefónica gives fifty "and one carries my name".' },
  ],
  B2: [
    { id: 'b2-cash', kind: 'doodle', doodle: 'cashUp', at: [180, 102], w: 26,
      why: 'Siemens Energy: cash-flow forecasting.' },
    { id: 'b2-cash-tag', kind: 'tag', at: [196, 117], size: 5.5, anchor: 'end', rot: -6, font: 'spray', text: bi('€€€', '€€€'),
      why: 'The flow in cash flow.' },
    { id: 'b2-mango', kind: 'doodle', doodle: 'mango', at: [184, 164], w: 12, rot: 14,
      why: 'Tropical Millenium: patterns in avocados and mangos (the fruit thread starts here).' },
    { id: 'b2-glass', kind: 'doodle', doodle: 'magnifier', at: [182, 192], w: 16, rot: -10,
      why: 'EY: chasing irregularities in the accounts.' },
    { id: 'b2-gotcha', kind: 'tag', at: [198, 210], size: 4.6, anchor: 'end', rot: -4, font: 'hand', tone: 'ultra', text: bi('¡pillado!', 'gotcha!'),
      why: 'An irregularity found.' },
    { id: 'b2-robot', kind: 'doodle', doodle: 'robot', at: [182, 134], w: 11, rot: 6,
      why: 'Accenture: multi-agent systems for Spanish banks.' },
    { id: 'b2-robot-tag', kind: 'tag', at: [198, 151], size: 3, anchor: 'end', font: 'stencil', text: bi('BIP · BOP', 'BEEP · BOOP'),
      why: 'What the agents say to each other.' },
  ],
  C2: [
    { id: 'c2-spots', kind: 'doodle', doodle: 'spots', at: [181, 38], w: 20,
      why: 'Gray–Scott: two chemicals and pretty Turing spots.' },
    { id: 'c2-spots-tag', kind: 'tag', at: [168, 41], size: 4.4, anchor: 'end', rot: -4, font: 'hand', text: bi('¡manchas!', 'spots!'),
      why: '"manchas bonitas".' },
    { id: 'c2-burst', kind: 'doodle', doodle: 'burst', at: [188, 70], w: 18,
      why: 'A collision in the L1 trigger.' },
    { id: 'c2-boom', kind: 'tag', at: [176, 78], size: 5, anchor: 'end', rot: -3, font: 'spray', text: bi('¡BOOM! en 1 µs', 'BOOM! in 1 µs'),
      why: 'Rare events found within a budget of microseconds.' },
    { id: 'c2-zero', kind: 'tag', at: [14, 270], size: 3.5, font: 'stencil', text: bi('10 experimentos · 0 explosiones (casi)', '10 experiments · 0 explosions (almost)'),
      why: 'Ten mini experiments, and the BOOM above.' },
  ],
  D2: [
    { id: 'd2-flame', kind: 'doodle', doodle: 'flame', at: [19, 72], w: 11, rot: -6,
      why: 'FireScope 3D: a wildfire in a digital twin.' },
    { id: 'd2-flame-tag', kind: 'tag', at: [28, 77], size: 4.6, rot: -3, font: 'hand', text: bi('¡fuego! (digital)', 'fire! (digital)'),
      why: 'Nobody got burnt.' },
    { id: 'd2-talk', kind: 'doodle', doodle: 'bubbles', at: [184, 33], w: 26,
      why: 'Villa Treny: six agents arguing every day.' },
    { id: 'd2-talk-tag', kind: 'tag', at: [170, 47], size: 4.2, anchor: 'end', rot: -3, font: 'stencil', text: bi('bla bla ×6', 'blah blah ×6'),
      why: 'Six personalities.' },
    { id: 'd2-commit', kind: 'tag', at: [14, 270], size: 3.5, font: 'stencil', text: bi('git commit -m "ya funciona"', 'git commit -m "works now"'),
      why: 'Code projects: every one of them had this commit.' },
  ],
  A3: [
    { id: 'a3-trophy', kind: 'doodle', doodle: 'trophy', at: [178, 36], w: 20, rot: 8,
      why: 'Three first prizes.' },
    { id: 'a3-three', kind: 'tag', at: [164, 54], size: 10, anchor: 'end', rot: -8, font: 'spray', drip: true, text: bi('×3', '×3'),
      why: '3 primeros premios.' },
    { id: 'a3-ball', kind: 'doodle', doodle: 'football', at: [172, 122], w: 8,
      why: 'FC Barcelona More Than a Hack: 23rd of 760 (C3 admits he is bad at football).' },
    { id: 'a3-ball-tag', kind: 'tag', at: [165, 124.5], size: 3.8, anchor: 'end', rot: -3, font: 'hand', text: bi('sin saber jugar', 'can’t even play'),
      why: 'The football joke from C3.' },
    { id: 'a3-chonk', kind: 'doodle', doodle: 'cat', at: [113, 113], w: 7,
      why: 'Le Chonk, the Mistral hackathon he won: a chonky cat.' },
    { id: 'a3-chonk-tag', kind: 'tag', at: [118.5, 116], size: 3.6, font: 'hand', text: bi('chonk', 'chonk'),
      why: 'Le Chonk.' },
  ],
  B3: [
    { id: 'b3-rocket', kind: 'doodle', doodle: 'mangoRocket', at: [170, 44], w: 28, rot: 38,
      why: 'Frulogy: a mango rocket for +150% producer margin.' },
    { id: 'b3-moon', kind: 'tag', at: [104, 72], size: 7, rot: -8, drip: true, font: 'spray', text: bi('¡a la luna!', 'to the moon!'),
      why: 'What a startup chart is supposed to do.' },
    { id: 'b3-spark', kind: 'doodle', doodle: 'sparkle', at: [128, 26], w: 6,
      why: 'Where the rocket is going.' },
    { id: 'b3-half', kind: 'tag', at: [198, 150], size: 4.2, anchor: 'end', rot: -3, font: 'hand', tone: 'ultra', text: bi('−0,5:\nun aguacate pocho', '−0.5:\none bad avocado'),
      why: 'Where the missing half star of the 4.5 / 5 went.' },
    { id: 'b3-next-order', kind: 'tag', at: [64, 152], size: 3.5, font: 'stencil', text: bi('#301: ¿tú?', '#301: you?'),
      why: 'More than 300 orders: the next one could be the reader’s.' },
  ],
  C3: [
    { id: 'c3-clap', kind: 'doodle', doodle: 'clapper', at: [152, 177], w: 11, rot: 6,
      why: 'Festival de Málaga: documentary jury.' },
    { id: 'c3-cut', kind: 'tag', at: [142, 179], size: 3.8, anchor: 'end', rot: -3, font: 'hand', tone: 'ultra', text: bi('¡corten!', 'cut!'),
      why: 'What a jury member wants to shout.' },
    { id: 'c3-sun', kind: 'doodle', doodle: 'sun', at: [128, 224], w: 10, soft: true,
      why: 'The sundial day in Paraguay: a sun over the photograph.' },
  ],
  D3: [
    { id: 'd3-trail', kind: 'arrow', from: [22, 81], to: [166, 67], bend: -12, dash: true, head: false,
      why: 'The flight path out of Málaga.' },
    { id: 'd3-plane', kind: 'doodle', doodle: 'plane', at: [178, 64], w: 16, rot: -10,
      why: 'A paper plane, made of this sheet.' },
    { id: 'd3-next', kind: 'tag', at: [198, 79], size: 4.6, rot: -3, anchor: 'end', font: 'hand', tone: 'hot', text: bi('¿y la siguiente?', 'where next?'),
      why: 'Four cities so far.' },
    { id: 'd3-ahoj', kind: 'tag', at: [198, 208], size: 7, anchor: 'end', rot: -6, drip: true, font: 'tag', text: bi('Ahoj!', 'Ahoj!'),
      why: 'Hello in Slovak: a whole Erasmus year in Bratislava.' },
    { id: 'd3-codes', kind: 'tag', at: [56, 61], size: 3.5, rot: -4, font: 'stencil', text: bi('AGP · NTE · VAR · KUN · BTS', 'AGP · NTE · VAR · KUN · BTS'),
      why: 'The airport codes of Málaga and the four cities.' },
  ],
  A4: [
    { id: 'a4-hola', kind: 'tag', at: [198, 125], size: 5.6, rot: -4, anchor: 'end', font: 'hand', text: bi('¡hola!', 'hola!'),
      why: 'Spanish, native.' },
    { id: 'a4-salut', kind: 'tag', at: [198, 175], size: 5.6, rot: 3, anchor: 'end', font: 'scrawl', tone: 'ultra', text: bi('salut !', 'salut !'),
      why: 'French, native.' },
    { id: 'a4-hi', kind: 'tag', at: [198, 224], size: 5.6, rot: -3, anchor: 'end', font: 'spray', text: bi('hi!', 'hi!'),
      why: 'English, C2.' },
    { id: 'a4-python', kind: 'tag', at: [196, 251], size: 4.6, anchor: 'end', rot: -4, font: 'hand', text: bi('+ Python (nativo)', '+ Python (native)'),
      why: 'The fourth language every data scientist speaks.' },
    { id: 'a4-python-spark', kind: 'doodle', doodle: 'sparkle', at: [129, 247], w: 5,
      why: 'Sparkle.' },
    { id: 'a4-score', kind: 'tag', at: [122, 224], size: 3.5, font: 'stencil', text: bi('/230', '/230'),
      why: 'Cambridge C2 is scored out of 230.' },
  ],
  B4: [
    { id: 'b4-towel', kind: 'doodle', doodle: 'towel', at: [184, 38], w: 13, rot: 12,
      why: 'Douglas Adams is non-negotiable: always know where your towel is.' },
    { id: 'b4-42', kind: 'tag', at: [170, 50], size: 14, anchor: 'end', rot: -8, font: 'spray', drip: true, text: bi('42', '42'),
      why: 'The answer, also on the calculator and under "Don’t Panic" on C4.' },
    { id: 'b4-saturn', kind: 'doodle', doodle: 'saturn', at: [120, 95], w: 15, rot: -10, soft: true,
      why: 'Astronomy, in the empty corner of its cell.' },
    { id: 'b4-dice', kind: 'doodle', doodle: 'dice', at: [82, 155], w: 15, rot: 6, soft: true,
      why: 'Board games.' },
    { id: 'b4-diary', kind: 'tag', at: [140, 160], size: 5, rot: -4, soft: true, font: 'hand', text: bi('querido diario…', 'dear diary…'),
      why: 'The Diario cell, in its own empty corner.' },
  ],
  C4: [
    { id: 'c4-mic', kind: 'doodle', doodle: 'mic', at: [168, 98], w: 18, rot: 10, soft: true,
      why: 'Un Poco Absurdo, a summer podcast on philosophy and technology.' },
    { id: 'c4-nonsense', kind: 'tag', at: [150, 122], size: 4.6, anchor: 'end', rot: -3, soft: true, font: 'hand', text: bi('tonterías: 90%', 'nonsense: 90%'),
      why: '"La mayoría eran tonterías".' },
    { id: 'c4-mum', kind: 'tag', at: [54, 231], size: 4, rot: -3, soft: true, font: 'scrawl', text: bi('← mi madre ×5', '← my mum ×5'),
      why: 'Who left the five stars.' },
    { id: 'c4-rec', kind: 'tag', at: [180, 113], size: 3.5, soft: true, font: 'stencil', tone: 'hot', text: bi('● REC', '● REC'),
      why: 'The microphone is on.' },
    { id: 'c4-friends', kind: 'tag', at: [52, 224.5], size: 4, rot: -2, soft: true, font: 'hand', tone: 'hot', text: bi('← 100 = mis amigos', '← 100 = my friends'),
      why: 'Who the hundred listeners per episode were.' },
  ],
  D4: [
    { id: 'd4-coffee', kind: 'doodle', doodle: 'coffee', at: [176, 40], w: 22, rot: -6,
      why: '"Por si quieres tomar un café".' },
    { id: 'd4-treat', kind: 'tag', at: [160, 66], size: 6, anchor: 'end', rot: -6, drip: true, font: 'scrawl', text: bi('yo invito', 'my treat'),
      why: 'The coffee is on him.' },
    { id: 'd4-glow', kind: 'tag', at: [118, 246.5], size: 3.6, rot: -2, font: 'hand', text: bi('esta brilla ↓', 'this one glows ↓'),
      why: 'The lime ink in the colophon is the one that fluoresces under UV.' },
    { id: 'd4-end', kind: 'tag', at: [198, 291], size: 7, anchor: 'end', font: 'tag', drip: true, text: bi('fin.', 'the end.'),
      why: 'Last stop of the tour.' },
    { id: 'd4-write', kind: 'tag', at: [150, 147], size: 5, rot: -4, soft: true, font: 'scrawl', text: bi('← escríbeme', '← write to me'),
      why: 'Next to the email address.' },
  ],
};

const at = (projection: typeof europeProjection, lon: number, lat: number): At => {
  const point = projection([lon, lat]);
  return point ? [Math.round(point[0]), Math.round(point[1])] : [0, 0];
};
/** Málaga on the Europe map; the house sits out in the Atlantic, west of it. */
const MALAGA = at(europeProjection, -4.42, 36.72);
/** A memory card's top-left corner on the poster, by stamp number. */
const card = (n: number): [number, number] => {
  const pin = CALLOUTS.find((callout) => callout.n === n);
  return pin ? [boxes.europe.x + pin.x, boxes.europe.y + pin.y] : [0, 0];
};
const NORTHERN_LIGHTS = card(58);
const FJORDS = card(59);
/** The film's last frame (stamp 60, Abu Dhabi): three rows of twenty. */
const LAST_FRAME: [number, number] = [boxes.film.x + boxes.film.w - 46, boxes.film.y + boxes.film.h - 36];
/** The southern ocean at the foot of the world map, below Africa. */
const SOUTH = at(worldProjection, 40, -50);

/** On the landscape poster, in its own millimetres (1189 × 841). */
export const POSTER_GRAFFITI: readonly Piece[] = [
  { id: 'p-home', kind: 'doodle', doodle: 'house', at: [MALAGA[0] - 76, MALAGA[1] - 6], w: 30, rot: -6,
    why: 'Málaga, where every trip starts and ends.' },
  { id: 'p-home-tag', kind: 'tag', at: [MALAGA[0] - 76, MALAGA[1] + 32], size: 18, anchor: 'middle', rot: -6, font: 'scrawl', text: bi('casa', 'home'),
    why: 'Home.' },
  { id: 'p-home-arrow', kind: 'arrow', from: [MALAGA[0] - 60, MALAGA[1] - 4], to: [MALAGA[0] - 6, MALAGA[1]], bend: -8,
    why: 'From the house to Málaga.' },
  { id: 'p-togo', kind: 'tag', at: [boxes.world.x + 178, boxes.world.y + boxes.world.h + 20], size: 11, rot: -6, font: 'scrawl', text: bi('faltan', 'to go:'),
    why: '43 countries of 195, under the world map.' },
  { id: 'p-togo-n', kind: 'tag', at: [boxes.world.x + 222, boxes.world.y + boxes.world.h + 24], size: 22, rot: -6, font: 'spray', drip: true, text: bi('152', '152'),
    why: '195 − 43.' },
  { id: 'p-stamp', kind: 'doodle', doodle: 'stamp', at: [566, 88], w: 76, rot: -14,
    why: 'A neon passport stamp on a page of passport stamps.' },
  { id: 'p-ufo', kind: 'doodle', doodle: 'ufo', at: [NORTHERN_LIGHTS[0] + 29, NORTHERN_LIGHTS[1] + 14], w: 22, soft: true,
    why: 'The northern-lights photograph pinned over Lapland: that is not an aurora.' },
  { id: 'p-penguin', kind: 'doodle', doodle: 'penguin', at: [SOUTH[0] - 24, SOUTH[1] - 2], w: 20,
    why: 'Antarctica, the one continent without a stamp (and not even on the map).' },
  { id: 'p-penguin-tag', kind: 'tag', at: [SOUTH[0] - 8, SOUTH[1] + 6], size: 14, rot: -4, font: 'hand', text: bi('¿la Antártida?', 'Antarctica?'),
    why: 'An invitation.' },
  { id: 'p-home-coords', kind: 'tag', at: [MALAGA[0] - 76, MALAGA[1] + 46], size: 6, anchor: 'middle', rot: -6, font: 'stencil',
    text: bi('36°43′N 4°25′W', '36°43′N 4°25′W'),
    why: 'Málaga’s coordinates, as the night crew would mark a bay.' },
  { id: 'p-rain', kind: 'doodle', doodle: 'cloud', at: [FJORDS[0] + 18, FJORDS[1] + 8], w: 20, soft: true,
    why: 'Bergen, the rainiest city in Europe: a rain cloud over the pinned fjord photograph.' },
  { id: 'p-heat', kind: 'tag', at: [LAST_FRAME[0] + 30, LAST_FRAME[1] - 1], size: 9, anchor: 'middle', rot: -6, soft: true, font: 'hand', text: bi('45 °C', '45 °C'),
    why: 'Abu Dhabi, the last frame of the film: hot.' },
  { id: 'p-sign', kind: 'tag', at: [1160, 834], size: 22, anchor: 'end', font: 'tag', drip: true, text: bi('A·T', 'A·T'),
    why: 'The author’s tag on the poster.' },
];

/** One tag per table object, written just above it. Missing kinds are skipped. */
export const OBJECT_TAGS: Record<string, Bi> = {
  arcade: bi('¡récord!', 'high score!'),
  benford: bi('1 > 9, siempre', '1 > 9, always'),
  blackhole: bi('no te acerques', 'don’t get close'),
  braess: bi('+ calles = + atasco', '+ roads = + traffic'),
  buffon: bi('π con agujas', 'π from needles'),
  calculator: bi('= 42', '= 42'),
  chladni: bi('arena que baila', 'dancing sand'),
  chloroplast: bi('funciona con sol', 'solar powered'),
  coin: bi('¿cara o cruz?', 'heads or tails?'),
  descent: bi('todo cuesta abajo', 'all downhill'),
  dilemma: bi('¿te fías?', 'trust me?'),
  donotpress: bi('NO. (vale, sí)', 'DON’T. (ok, do)'),
  dunes: bi('esto lo hizo el viento', 'the wind did this'),
  epicycles: bi('Ptolomeo lo sabía', 'Ptolemy knew'),
  ferrofluid: bi('¡pinchos!', 'spiky!'),
  flower: bi('¡riégame!', 'water me!'),
  galton: bi('campana ✓', 'bell curve ✓'),
  garden: bi('riégame', 'water me'),
  hourglass: bi('aún hay tiempo', 'still time'),
  illusion: bi('son iguales, de verdad', 'same size, really'),
  life: bi('sigue vivo', 'still alive'),
  lorenz: bi('efecto mariposa', 'butterfly effect'),
  montyhall: bi('¡CAMBIA!', 'SWITCH!'),
  nautilus: bi('φ ≈ 1,618', 'φ ≈ 1.618'),
  pcalamp: bi('PC1 lo explica todo', 'PC1 explains it all'),
  petri: bi('no tocar', 'do not touch'),
  physarum: bi('+ listo que el metro', 'smarter than the tube'),
  randomwalk: bi('¿a dónde vas?', 'where to?'),
  regression: bi('r² aceptable', 'r², fine'),
  saturn: bi('¡ponle un anillo!', 'put a ring on it'),
  simpson: bi('¡depende!', 'it depends!'),
  telescope: bi('¿ves algo?', 'see anything?'),
  uvswitch: bi('apágame', 'switch me off'),
  voronoi: bi('mi zona', 'my turf'),
};

/** The measuring instruments get the night crew's stencil, the loud ones a
 *  fat marker; everything else is a pen note. */
export const OBJECT_HANDS: Record<string, Hand> = {
  benford: 'stencil', buffon: 'stencil', calculator: 'stencil', nautilus: 'stencil', regression: 'stencil',
  pcalamp: 'stencil', galton: 'stencil', braess: 'stencil', voronoi: 'stencil', saturn: 'spray',
  montyhall: 'spray', donotpress: 'scrawl', ferrofluid: 'scrawl', flower: 'scrawl', arcade: 'spray', blackhole: 'scrawl',
};

/** The galley's own note, under the last line of every dossier: the coffee
 *  D4 offers, owed to whoever read to the end. */
export const GALLEY_NOTE = bi('si has llegado hasta aquí, te debo un café', 'made it this far? I owe you a coffee');
/** Under a passport stamp read from the poster. */
export const GALLEY_STAMP_NOTE = bi('¿y el próximo sello?', 'and the next stamp?');
