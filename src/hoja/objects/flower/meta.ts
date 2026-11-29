import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

const { w, h } = cardSize('A6', false);

export const meta: ObjectMeta = {
  kind: 'flower',
  cluster: 'T3',
  name: { es: 'Pliego de herbario', en: 'Herbarium specimen' },
  caption: {
    es: 'Flor prensada en A6 · pulsa para desplegar la flor viva',
    en: 'Pressed flower on A6 sheet · click to unpress into bloom',
  },
  size: { w, h },
  scale: 'card',
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [w, 0], offset: -5.5, label: '105 mm' },
    { kind: 'linear', from: [w, 0], to: [w, h], offset: -5.5, label: '148 mm' },
  ],
};
