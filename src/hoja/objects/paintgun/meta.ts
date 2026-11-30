import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'paintgun',
  cluster: 'T3',
  name: { es: 'Aerógrafo de tintas', en: 'Spot-ink airbrush' },
  caption: {
    es: 'Elige una de las tres tintas, apunta y dispara sobre la mesa',
    en: 'Pick one of the three inks, aim, and spray onto the table',
  },
  info: {
    what: {
      es: 'Un aerógrafo con las tres tintas de la mesa y varias boquillas que cambian el tamaño de la mancha.',
      en: 'An airbrush with the table’s three inks and several nozzles that change the size of the mark.',
    },
    how: {
      es: 'Elige tinta y boquilla, pulsa el gatillo y haz clic en la mesa para pintar. Pulsa Esc para soltar el aerógrafo.',
      en: 'Choose an ink and nozzle, press the trigger and click the table to spray. Press Esc to put the airbrush down.',
    },
  },
  size: { w: 146, h: 48 },
  scale: 'real',
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 4], to: [146, 4], offset: -10, label: '146 mm' },
    { kind: 'linear', from: [43.5, 4], to: [64.5, 4], offset: -4.5, label: 'Ø 21 mm' },
    { kind: 'linear', from: [146, 11], to: [146, 25], offset: -5.5, label: '14 mm' },
  ],
};
