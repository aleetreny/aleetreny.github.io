import { bi } from '../../i18n';
import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

const size = cardSize('A7', true);

export const meta: ObjectMeta = {
  kind: 'regression',
  cluster: 'S3',
  name: bi('Regresión robusta', 'Robust regression'),
  caption: bi('Arrastra un solo punto y mira qué recta aguanta el tirón.', 'Drag a single dot and see which line holds its nerve.'),
  info: {
    what: {
      es: 'Si trazas una recta para resumir datos, el método clásico (MCO) se vuelve loco por culpa de un solo dato raro. La línea discontinua (Theil–Sen) ignora el susto y aguanta firme.',
      en: 'When you fit a line to data, the classic method (OLS) gets yanked off course by a single weird point. The dashed line (Theil–Sen) shrugs off the outlier and stays steady.',
    },
    how: {
      es: 'Arrastra el punto amarillo bien lejos (o muévelo con las flechas), compara ambas rectas y pulsa Reiniciar.',
      en: 'Drag the lime dot far away (or nudge it with the arrows), compare both lines, and press Reset to restore it.',
    },
  },
  size,
  scale: 'card',
  dims: [
    { kind: 'linear', from: [0, 0], to: [size.w, 0], offset: -4, label: `${size.w} mm` },
    { kind: 'linear', from: [0, size.h], to: [0, 0], offset: -4, label: `${size.h} mm` },
  ],
};
