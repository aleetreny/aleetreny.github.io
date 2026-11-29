import { ISO } from '../../tokens';
import type { ObjectMeta } from '../types';

const [h, w] = ISO.A7;

export const meta: ObjectMeta = {
  kind: 'dunes',
  cluster: 'S1',
  name: { es: 'Campo de dunas', en: 'Dune field' },
  caption: { es: 'Activa el viento, mueve la piedra o rastrilla la arena.', en: 'Start the wind, move the stone or rake the sand.' },
  size: { w, h },
  scale: 'card',
  dims: [
    { kind: 'linear', from: [0, 0], to: [w, 0], offset: -5, label: '105 mm' },
    { kind: 'linear', from: [0, 0], to: [0, h], offset: 5, label: '74 mm' },
  ],
  heavy: true,
};
