import { ISO } from '../../tokens';
import type { ObjectMeta } from '../types';

const [h, w] = ISO.A7;

export const meta: ObjectMeta = {
  kind: 'dunes',
  cluster: 'S1',
  name: { es: 'Campo de dunas', en: 'Dune field' },
  caption: { es: 'Orienta el viento y sigue el desplazamiento de la arena.', en: 'Turn the wind and follow the moving sand.' },
  size: { w, h },
  scale: 'card',
  dims: [
    { kind: 'linear', from: [0, 0], to: [w, 0], offset: -5, label: '105 mm' },
    { kind: 'linear', from: [0, 0], to: [0, h], offset: 5, label: '74 mm' },
  ],
  heavy: true,
};
