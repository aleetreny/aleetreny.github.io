import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

const { w, h } = cardSize('A6', false);

export const meta: ObjectMeta = {
  kind: 'evolution',
  cluster: 'S1',
  name: { es: 'Selección natural', en: 'Natural selection' },
  caption: {
    es: 'Cambia el color de la corteza y mira a las polillas evolucionar.',
    en: 'Darken the birch bark and watch the moth population evolve.',
  },
  info: {
    what: {
      es: 'El hollín industrial oscureció los árboles en Inglaterra y las polillas oscuras se hicieron más comunes. Las aves tendían a capturar las que más destacaban.',
      en: 'Industrial soot darkened trees in England and dark peppered moths became more common. Birds tended to catch the ones that stood out.',
    },
    how: {
      es: 'Cambia el hollín, caza una polilla y pulsa Evolucionar. La gráfica sigue el tono medio de las polillas del modelo.',
      en: 'Change the soot, catch a moth and press Evolve. The chart tracks the mean shade of the model moths.',
    },
  },
  size: { w, h },
  scale: 'card',
  heavy: true,
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [w, 0], offset: -5.5, label: '105 mm' },
    { kind: 'linear', from: [w, 0], to: [w, h], offset: -5.5, label: '148 mm' },
  ],
};
