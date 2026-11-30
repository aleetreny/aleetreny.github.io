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
      es: 'Diez filas de rebotes independientes. El histograma converge a la binomial. La curva normal la aproxima mejor con p cerca de 0,5.',
      en: 'Ten rows of independent rebounds. The histogram converges to the binomial law. The normal curve approximates it best when p is near 0.5.',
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
