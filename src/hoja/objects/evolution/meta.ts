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
      es: 'En la Revolución Industrial, el hollín oscureció los abedules de Inglaterra y en pocas décadas la polilla moteada pasó de blanca a negra: los pájaros comían las que destacaban.',
      en: 'During the Industrial Revolution, soot darkened England’s birch trees and within decades peppered moths shifted from pale to black—birds simply ate whichever stood out.',
    },
    how: {
      es: 'Mueve el hollín de la corteza, haz clic sobre las polillas para cazar como un pájaro y mira la gráfica de genes debajo.',
      en: 'Slide the bark soot level, click moths directly to hunt like a bird, and track the dark-gene curve shifting underneath.',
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
