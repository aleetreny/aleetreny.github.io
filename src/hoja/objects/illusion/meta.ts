import { bi } from '../../i18n';
import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

const size = cardSize('A7', true);

export const meta: ObjectMeta = {
  kind: 'illusion',
  cluster: 'T3',
  name: bi('Banco perceptivo', 'Perceptual bench'),
  caption: bi('Líneas paralelas y luminancia idéntica verificables.', 'Strictly parallel lines and equal luminance you can verify.'),
  info: {
    what: {
      es: 'Dos efectos reales de la corteza visual: en el muro del café líneas perfectamente paralelas parecen inclinadas; en contraste simultáneo dos tonos idénticos parecen distintos.',
      en: 'Two real visual-cortex effects: in the Café Wall illusion strictly parallel lines look wedged; in simultaneous contrast two identical shades look different.',
    },
    how: {
      es: 'Alterna entre Café Wall y Contraste, mueve el desfase y pulsa Verificar o Puente para romper la ilusión.',
      en: 'Switch between Café Wall and Contrast, slide the phase and press Verify or Bridge to break the illusion.',
    },
  },
  size,
  scale: 'card',
  dims: [
    { kind: 'linear', from: [0, 0], to: [size.w, 0], offset: -4, label: `${size.w} mm` },
    { kind: 'linear', from: [0, size.h], to: [0, 0], offset: -4, label: `${size.h} mm` },
  ],
};
