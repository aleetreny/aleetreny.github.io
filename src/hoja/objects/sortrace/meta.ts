import type { ObjectMeta } from '../types';

export const W = 144;
export const H = 86;

export const meta: ObjectMeta = {
  kind: 'sortrace',
  cluster: 'S3',
  name: { es: 'Pista de ordenación', en: 'Sorting race track' },
  caption: {
    es: 'Cuatro algoritmos clásicos corren a ordenar las mismas barras a la vez.',
    en: 'Four classic algorithms race head-to-head to sort the exact same bars.',
  },
  info: {
    what: {
      es: 'Cuatro algoritmos ordenan la misma lista. Dales datos casi ordenados y verás lo poco que se mueve Inserción. Los puestos cuentan pasos del modelo.',
      en: 'Four algorithms sort the same list. Give them nearly sorted data and see how little Insertion has to move. The podium counts steps in the model.',
    },
    how: {
      es: 'Elige el orden inicial y pulsa la corona para dar la salida. Compara el podio y el contador de comparaciones.',
      en: 'Pick the input order and press the crown to start. Compare the podium and the comparison count.',
    },
  },
  size: { w: W, h: H },
  scale: 'real',
  heavy: true,
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [W, 0], offset: -5.5, label: `${W} mm` },
    { kind: 'linear', from: [W, 0], to: [W, H], offset: -5.5, label: `${H} mm` },
  ],
};
