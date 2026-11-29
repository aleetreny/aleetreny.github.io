import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'blackhole',
  cluster: 'S2',
  name: { es: 'Lente de Schwarzschild', en: 'Schwarzschild lens' },
  caption: {
    es: 'Mueve la sombra sobre una cuadrícula de estrellas. La luz UV revela el disco.',
    en: 'Move the shadow over a star grid. UV light reveals the disk.',
  },
  size: { w: 105, h: 148 },
  scale: 'card',
  heavy: true,
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [105, 0], offset: -5, label: '105 mm' },
    { kind: 'linear', from: [105, 0], to: [105, 148], offset: -5, label: '148 mm' },
  ],
};
