import { bi } from '../../i18n';
import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

const size = cardSize('A7', true);

export const meta: ObjectMeta = {
  kind: 'montyhall',
  cluster: 'S3',
  name: bi('Tres puertas', 'Three doors'),
  caption: bi('Un concurso con truco: ¿te quedas con tu puerta o cambias?', 'A sneaky game show: stick with your door or switch?'),
  info: {
    what: {
      es: 'Eliges una puerta buscando el coche y el presentador abre otra con cabra. Aunque parezca 50/50, cambiar gana dos de cada tres veces: ¡a mí también me costó creérmelo!',
      en: 'You pick a door hoping for a car, and the host opens another showing a goat. It feels 50/50, yet switching wins two times out of three — it took me a while to believe it too!',
    },
    how: {
      es: 'Elige una puerta y decide si cambias. Pulsa Simular para jugar mil de golpe y prueba con más puertas en n.',
      en: 'Pick a door and decide whether to switch. Hit Simulate to play hundreds at once, or try more doors with n.',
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
