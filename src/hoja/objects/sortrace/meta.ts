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
      es: 'Burbuja, Inserción, Quicksort y Mergesort compiten paso a paso con los mismos datos. Al azar ganan los rápidos, pero si la lista ya viene casi ordenada, Inserción da la campanada.',
      en: 'Bubble, Insertion, Quicksort and Mergesort race step by step on identical data. On random input the fast ones win, yet on a nearly sorted list Insertion pulls a huge upset.',
    },
    how: {
      es: 'Pulsa la corona superior para dar la salida, elige el orden inicial abajo y compara comparaciones y podios.',
      en: 'Press the top stopwatch crown to start the race, pick the input order below, and compare operations and finishes.',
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
