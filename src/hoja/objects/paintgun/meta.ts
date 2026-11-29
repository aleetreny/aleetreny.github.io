import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'paintgun',
  cluster: 'T3',
  name: { es: 'Aerógrafo de tintas', en: 'Spot-ink airbrush' },
  caption: {
    es: 'Elige una de las tres tintas, apunta y dispara sobre la mesa',
    en: 'Pick one of the three inks, aim, and spray onto the table',
  },
  size: { w: 146, h: 48 },
  scale: 'real',
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 4], to: [146, 4], offset: -7, label: '146 mm' },
    { kind: 'diameter', centre: [54, 18], r: 10.5, angle: -Math.PI / 4, label: 'Ø 21 mm' },
    { kind: 'linear', from: [146, 11], to: [146, 25], offset: -5.5, label: '14 mm' },
  ],
};
