import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'chladni',
  cluster: 'S2',
  name: { es: 'Placa de Chladni', en: 'Chladni plate' },
  caption: {
    es: 'Arquea el borde o cambia de modo. Frecuencias ilustrativas.',
    en: 'Bow the edge or change modes. Illustrative frequencies.',
  },
  info: {
    what: {
      es: 'Las figuras de Chladni aparecen cuando la arena se acumula en las líneas de una placa vibrante que apenas se mueven.',
      en: 'Chladni figures appear when sand gathers along the lines of a vibrating plate that barely move.',
    },
    how: {
      es: 'Arrastra por el borde para excitar la placa, o elige un modo con el deslizador y pulsa Vibrar o Intro.',
      en: 'Drag along the edge to excite the plate, or choose a mode with the slider and press Vibrate or Enter.',
    },
  },
  size: { w: 100, h: 100 },
  scale: 'real',
  heavy: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [100, 0], offset: -5, label: '100 mm' },
    { kind: 'linear', from: [100, 0], to: [100, 100], offset: -5, label: '100 mm' },
  ],
};
