import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

const { w, h } = cardSize('A6', true);

export const meta: ObjectMeta = {
  kind: 'garden',
  cluster: 'T3',
  name: { es: 'Semillero botánico', en: 'Botanical seed tray' },
  caption: {
    es: 'Riega cada celda: sistemas-L y filotaxis en ángulo áureo',
    en: 'Click to water: L-systems and golden-angle phyllotaxis',
  },
  size: { w, h },
  scale: 'card',
  heavy: true,
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [w, 0], offset: -5.5, label: '148 mm' },
    { kind: 'linear', from: [w, 0], to: [w, h], offset: -5.5, label: '105 mm' },
  ],
};
