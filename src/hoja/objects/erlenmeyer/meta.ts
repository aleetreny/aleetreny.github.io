import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'erlenmeyer',
  cluster: 'S1',
  name: { es: 'Matraz de valoración', en: 'Titration flask' },
  caption: {
    es: 'Echa gota a gota hasta que una sola vire todo el matraz de color.',
    en: 'Add drops one by one until a single drop snaps the whole flask.',
  },
  info: {
    what: {
      es: 'En una valoración ácido-base echas gotas sin que pase casi nada… hasta que una sola gota en el punto de equivalencia dispara el pH y vira todo el matraz de lima a azul.',
      en: 'In an acid-base titration you drip drop after drop with barely a change—until one single drop at equivalence flips the pH across a cliff and snaps the whole flask from lime to blue.',
    },
    how: {
      es: 'Abre la llave de la bureta o pulsa +1 gota, agita el matraz con el puntero y mira la curva en la base.',
      en: 'Click the burette tap or +1 drop, swirl the flask with your pointer, and watch the curve on the stand.',
    },
  },
  size: { w: 88, h: 132 },
  scale: 'real',
  heavy: true,
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [88, 0], offset: -5.5, label: '88 mm' },
    { kind: 'linear', from: [88, 0], to: [88, 132], offset: -5.5, label: '132 mm' },
    { kind: 'linear', from: [12, 132], to: [76, 132], offset: 5.5, label: 'Ø 64 mm' },
  ],
};
