import { bi } from '../../i18n';
import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

const size = cardSize('A7', false);

export const meta: ObjectMeta = {
  kind: 'galton',
  cluster: 'S3',
  name: bi('Tablero de Galton', 'Galton board'),
  caption: bi('Suelta bolas por los clavos y ve emerger la campana.', 'Drop beads through the pins and watch the bell curve emerge.'),
  info: {
    what: {
      es: 'Un tablero de Galton de diez filas. Cada bola rebota al azar izquierda o derecha y el histograma converge a la distribución binomial y a la campana normal.',
      en: 'A ten-row Galton board. Each bead bounces randomly left or right, and the stacked bins converge to the binomial law and the Gaussian bell curve.',
    },
    how: {
      es: 'Pulsa +25 para soltar bolas, inclina el sesgo p con el deslizador para desplazar la campana y pulsa ↺ para vaciar.',
      en: 'Press +25 to drop beads, slide bias p to skew the bell curve and press ↺ to clear the bins.',
    },
  },
  size,
  scale: 'card',
  heavy: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [size.w, 0], offset: -4.5, label: `${size.w} mm` },
    { kind: 'linear', from: [size.w, 0], to: [size.w, size.h], offset: -4.5, label: `${size.h} mm` },
  ],
};
