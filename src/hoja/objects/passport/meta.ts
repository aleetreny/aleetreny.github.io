import type { ObjectMeta } from '../types';

/** ICAO Doc 9303 TD3 passport booklet: 88 × 125 mm closed. */
export const meta: ObjectMeta = {
  kind: 'passport',
  cluster: 'T1',
  name: { es: 'Pasaporte', en: 'Passport' },
  caption: { es: '60 sellos · tinta UV', en: '60 stamps · UV ink' },
  size: { w: 88, h: 125 },
  scale: 'real',
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [88, 0], offset: -6, label: '88 mm' },
    { kind: 'linear', from: [88, 0], to: [88, 125], offset: -6, label: '125 mm' },
  ],
};
