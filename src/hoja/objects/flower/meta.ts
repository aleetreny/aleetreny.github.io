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
  info: {
    what: {
      es: 'Un pliego de herbario con un ejemplar ficticio de jara de Málaga. La flor recupera el volumen que perdería al prensarse.',
      en: 'A herbarium sheet with a fictional rockrose specimen from Málaga. The flower regains the volume it would lose in a press.',
    },
    how: {
      es: 'Pulsa el pliego o Intro para desplegar la flor y vuelve a pulsar para prensarla.',
      en: 'Click the sheet or press Enter to open the bloom, then press again to flatten it.',
    },
  },
  size: { w, h },
  scale: 'card',
  uv: true,
  direct: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [w, 0], offset: -5.5, label: '105 mm' },
    { kind: 'linear', from: [w, 0], to: [w, h], offset: -5.5, label: '148 mm' },
  ],
};
