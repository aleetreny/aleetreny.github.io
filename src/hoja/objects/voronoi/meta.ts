import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'voronoi',
  cluster: 'S2',
  name: { es: 'Teselación de Voronoi', en: 'Voronoi tessellation' },
  caption: {
    es: 'Coloca semillas, arrástralas y aplica un paso de Lloyd.',
    en: 'Place and drag seeds, then apply a Lloyd step.',
  },
  size: { w: 74, h: 105 },
  scale: 'card',
  heavy: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [74, 0], offset: -5, label: '74 mm' },
    { kind: 'linear', from: [74, 0], to: [74, 105], offset: -5, label: '105 mm' },
  ],
};
