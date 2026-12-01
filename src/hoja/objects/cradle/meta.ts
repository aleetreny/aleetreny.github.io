import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'cradle',
  cluster: 'T2',
  name: { es: 'Péndulo de Newton', en: 'Newton’s cradle' },
  caption: {
    es: 'Tira de una, dos o tres bolas: siempre sale disparado el mismo número al otro lado.',
    en: 'Pull back one, two, or three spheres: the exact same number shoots out the far side.',
  },
  info: {
    what: {
      es: 'Cinco bolas de acero en fila. Al chocar se conservan impulso y energía a la vez, atravesando las bolas quietas del centro para disparar el mismo número por el otro extremo.',
      en: 'Five steel spheres in a row. Impact conserves momentum and energy together, passing straight through the still center spheres to launch the exact same count out the far end.',
    },
    how: {
      es: 'Arrastra cualquier bola hacia fuera y suéltala, o pulsa 1, 2, 3, 4 o 1↔1 en la base para probar distintas combinaciones.',
      en: 'Drag any sphere outward and let go, or press 1, 2, 3, 4, or 1↔1 on the base to launch different combinations.',
    },
  },
  size: { w: 114, h: 88 },
  scale: 'real',
  heavy: true,
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [114, 0], offset: -5.5, label: '114 mm' },
    { kind: 'linear', from: [114, 0], to: [114, 88], offset: -5.5, label: '88 mm' },
  ],
};
