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
  caption: bi('Una moneda algo trucada: lánzala y descubre hacia qué lado se inclina.', 'A slightly rigged coin: flip it and figure out which way it leans.'),
  info: {
    what: {
      es: 'Esta moneda tiene truco, pero no te digo cuánto. Con cada lanzamiento la tarjeta afina su apuesta sobre la cara A, como cuando pruebas algo varias veces hasta pillarle el truco.',
      en: 'This coin is secretly loaded, though I will not say by how much. Each toss sharpens the card’s guess for side A, just like trying something until you spot the pattern.',
    },
    how: {
      es: 'Pulsa la moneda al menos ocho veces y verás aparecer la estimación y cómo se estrecha con cada tirada.',
      en: 'Click the coin at least eight times to see the guess appear and narrow down with every toss.',
    },
  },
  size,
  scale: 'real',
  heavy: true,
  dims: [
    { kind: 'diameter', centre: [radius, size.h / 2], r: radius, angle: Math.PI, label: 'Ø 23.25 mm' },
    { kind: 'linear', from: [0, 0], to: [size.w, 0], offset: -4, label: `${size.w} mm` },
    { kind: 'linear', from: [size.w, 0], to: [size.w, size.h], offset: -4, label: `${size.h} mm` },
  ],
};
