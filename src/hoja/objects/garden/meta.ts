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
  info: {
    what: {
      es: 'Un semillero con seis plantas simuladas. Se ramifican con sistemas L y algunas colocan hojas o semillas siguiendo el ángulo áureo.',
      en: 'A tray of six simulated plants. They branch using L-systems, and some arrange leaves or seeds at the golden angle.',
    },
    how: {
      es: 'Pulsa una celda para regarla, o usa las flechas e Intro. Pulsa W para regarlas todas y R para volver a sembrar.',
      en: 'Click a cell to water it, or use the arrows and Enter. Press W to water all cells and R to resow.',
    },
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
