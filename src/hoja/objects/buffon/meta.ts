import { bi } from '../../i18n';
import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

const size = cardSize('A7', false);

export const meta: ObjectMeta = {
  kind: 'buffon',
  cluster: 'S3',
  name: bi('Aguja de Buffon', 'Buffon’s needle'),
  caption: bi('Lanza agujas sobre líneas paralelas para estimar π.', 'Drop needles onto parallel lines to estimate π.'),
  info: {
    what: {
      es: 'El experimento de la aguja de Buffon: al lanzar agujas sobre rayas paralelas, la proporción que cruza una línea vale 2L/(πt) y permite estimar π por pura geometría.',
      en: 'Buffon’s needle experiment: dropping needles across parallel lines yields crossings with probability 2L/(πt), estimating π purely from geometry.',
    },
    how: {
      es: 'Pulsa +1 o +50 para lanzar agujas, ajusta la relación L/t y observa cómo la curva de estimación converge a π.',
      en: 'Press +1 or +50 to drop needles, adjust the ratio L/t and watch the estimate trace converge to π.',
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
