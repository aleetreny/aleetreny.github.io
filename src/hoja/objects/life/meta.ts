import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'life',
  cluster: 'S2',
  name: { es: 'Juego de la vida', en: 'Game of Life' },
  caption: {
    es: 'Dibuja células y observa las generaciones sobre un toro.',
    en: 'Draw cells and watch generations evolve on a torus.',
  },
  info: {
    what: {
      es: 'El juego de la vida de Conway. Cada célula nace, sobrevive o muere según cuántas vecinas vivas tiene, y los bordes están conectados.',
      en: 'Conway’s Game of Life. Each cell is born, survives or dies according to its live neighbours, and the edges wrap around.',
    },
    how: {
      es: 'Dibuja células o coloca un patrón, pulsa Iniciar o +1 paso para ver cómo cambia y Vaciar para empezar de cero.',
      en: 'Draw cells or place a pattern, press Run or +1 step to see it evolve, and Clear to start again.',
    },
  },
  size: { w: 74, h: 105 },
  scale: 'card',
  heavy: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [74, 0], offset: -5, label: '74 mm' },
    { kind: 'linear', from: [74, 0], to: [74, 105], offset: -5, label: '105 mm' },
  ],
};
