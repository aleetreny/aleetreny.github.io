import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'chladni',
  cluster: 'S2',
  name: { es: 'Placa de Chladni', en: 'Chladni plate' },
  caption: {
    es: 'Arquea el borde o cambia de modo. Frecuencias ilustrativas.',
    en: 'Bow the edge or change modes. Illustrative frequencies.',
  },
  size: { w: 100, h: 100 },
  scale: 'real',
  heavy: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [100, 0], offset: -5, label: '100 mm' },
    { kind: 'linear', from: [100, 0], to: [100, 100], offset: -5, label: '100 mm' },
  ],
};
