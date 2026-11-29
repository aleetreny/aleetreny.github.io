import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'life',
  cluster: 'S2',
  name: { es: 'Juego de la vida', en: 'Game of Life' },
  caption: {
    es: 'Dibuja células y observa las generaciones sobre un toro.',
    en: 'Draw cells and watch generations evolve on a torus.',
  },
  size: { w: 74, h: 105 },
  scale: 'card',
  heavy: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [74, 0], offset: -5, label: '74 mm' },
    { kind: 'linear', from: [74, 0], to: [74, 105], offset: -5, label: '105 mm' },
  ],
};
