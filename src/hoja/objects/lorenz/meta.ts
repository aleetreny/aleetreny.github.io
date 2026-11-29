import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'lorenz',
  cluster: 'S2',
  name: { es: 'Taza de Lorenz', en: 'Lorenz cup' },
  caption: {
    es: 'Sigue dos trayectorias que parten a una milésima de distancia.',
    en: 'Follow two trajectories that start one thousandth apart.',
  },
  size: { w: 120, h: 120 },
  scale: 'real',
  heavy: true,
  dims: [
    { kind: 'linear', from: [0, 60], to: [120, 60], offset: -65, label: 'Ø 120 mm' },
  ],
};
