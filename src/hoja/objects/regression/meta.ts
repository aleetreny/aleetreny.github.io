import { bi } from '../../i18n';
import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

const size = cardSize('A7', true);

export const meta: ObjectMeta = {
  kind: 'regression',
  cluster: 'S3',
  name: bi('Regresión robusta', 'Robust regression'),
  caption: bi('Arrastra un punto y compara las dos rectas.', 'Drag a point and compare the two fits.'),
  info: {
    what: {
      es: 'Dos rectas ajustadas a los mismos datos, una por mínimos cuadrados y otra por Theil–Sen. Un solo punto basta para ver cuánto cambia cada una.',
      en: 'Two lines fit the same data, one by least squares and one by Theil–Sen. Moving a single point can show how much each fit changes.',
    },
    how: {
      es: 'Arrastra un punto o selecciónalo y muévelo con las flechas. Compara las rectas y pulsa Reiniciar para recuperar los datos.',
      en: 'Drag a point or select it and use the arrow keys. Compare the lines and press Reset to restore the original data.',
    },
  },
  size,
  scale: 'card',
  dims: [
    { kind: 'linear', from: [0, 0], to: [size.w, 0], offset: -4, label: `${size.w} mm` },
    { kind: 'linear', from: [0, size.h], to: [0, 0], offset: -4, label: `${size.h} mm` },
  ],
};
