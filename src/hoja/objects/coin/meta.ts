import { bi } from '../../i18n';
import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

export const diameter = 23.25;
export const radius = diameter / 2;
export const cardLeft = diameter + 5;
const card = cardSize('A8', true);
const size = { w: cardLeft + card.w, h: card.h };

export const meta: ObjectMeta = {
  kind: 'coin',
  cluster: 'S3',
  name: bi('Moneda de ensayo', 'Trial coin'),
  caption: bi('Lanza la moneda y observa cómo cambia la estimación.', 'Flip the coin and see how the estimate changes.'),
  info: {
    what: {
      es: 'Una moneda con sesgo y un registro bayesiano. A partir de ocho lanzamientos puedes ver qué probabilidad de sacar A sugieren los datos.',
      en: 'A biased coin and a Bayesian record. After eight tosses you can see what probability of landing on A the data suggest.',
    },
    how: {
      es: 'Lanza la moneda al menos ocho veces y mira cómo cambian la estimación y su intervalo con cada tirada.',
      en: 'Toss the coin at least eight times and watch the estimate and its interval change with each toss.',
    },
  },
  size,
  scale: 'real',
  heavy: true,
  dims: [
    { kind: 'diameter', centre: [radius, size.h / 2], r: radius, angle: -Math.PI / 3, label: '⌀ 23.25 mm' },
    { kind: 'linear', from: [0, 0], to: [size.w, 0], offset: -4, label: `${size.w} mm` },
    { kind: 'linear', from: [size.w, 0], to: [size.w, size.h], offset: -4, label: `${size.h} mm` },
  ],
};
