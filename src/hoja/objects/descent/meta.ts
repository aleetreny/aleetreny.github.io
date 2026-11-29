import { bi } from '../../i18n';
import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

const size = cardSize('A6', true);

export const meta: ObjectMeta = {
  kind: 'descent',
  cluster: 'S3',
  name: bi('Carrera de descenso', 'Descent race'),
  caption: bi('Elige un punto de partida para cuatro optimizadores.', 'Choose a starting point for four optimisers.'),
  size,
  scale: 'card',
  heavy: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [size.w, 0], offset: -4, label: `${size.w} mm` },
    { kind: 'linear', from: [0, size.h], to: [0, 0], offset: -4, label: `${size.h} mm` },
  ],
};
