import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'telescope',
  cluster: 'T3',
  name: { es: 'Catalejo · Cielo de Málaga', en: 'Spyglass · Málaga sky' },
  caption: {
    es: 'Ocular astronómico con el cielo real sobre Málaga ahora mismo',
    en: 'Astronomical eyepiece showing the live sky over Málaga right now',
  },
  size: { w: 160, h: 32 },
  scale: 'real',
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 1], to: [160, 1], offset: -6, label: '160 mm' },
    { kind: 'linear', from: [0, 1], to: [0, 31], offset: 5.5, label: 'Ø 30 mm' },
    { kind: 'linear', from: [160, 6.5], to: [160, 25.5], offset: -5.5, label: 'Ø 19 mm' },
  ],
};
