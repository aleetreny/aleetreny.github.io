import { bi } from '../../i18n';
import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

const size = cardSize('A7', true);

export const meta: ObjectMeta = {
  kind: 'montyhall',
  cluster: 'S3',
  name: bi('Tres puertas', 'Three doors'),
  caption: bi('Elige una puerta, luego quédate o cambia.', 'Pick a door, then stay or switch.'),
  size,
  scale: 'card',
  heavy: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [size.w, 0], offset: -4, label: `${size.w} mm` },
    { kind: 'linear', from: [0, size.h], to: [0, 0], offset: -4, label: `${size.h} mm` },
  ],
};
