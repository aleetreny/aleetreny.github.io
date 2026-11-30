import { bi } from '../../i18n';
import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

const size = cardSize('A7', true);

export const meta: ObjectMeta = {
  kind: 'montyhall',
  cluster: 'S3',
  name: bi('Tres puertas', 'Three doors'),
  caption: bi('Elige una puerta, luego quédate o cambia.', 'Pick a door, then stay or switch.'),
  info: {
    what: {
      es: 'En el problema de Monty Hall eliges una de tres puertas y el anfitrión abre otra con una cabra. Cambiar de puerta gana dos de cada tres veces a la larga.',
      en: 'In the Monty Hall problem you pick one of three doors and the host reveals a goat behind another. Switching wins two times out of three in the long run.',
    },
    how: {
      es: 'Elige una puerta y decide si te quedas o cambias. Usa Simular para probar muchas partidas y el selector n para ver otras opciones.',
      en: 'Pick a door and stay or switch. Use Simulate to run many games and the n selector to compare other door counts.',
    },
  },
  size,
  scale: 'card',
  heavy: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [size.w, 0], offset: -4, label: `${size.w} mm` },
    { kind: 'linear', from: [0, size.h], to: [0, 0], offset: -4, label: `${size.h} mm` },
  ],
};
