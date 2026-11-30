import { ISO } from '../../tokens';
import type { ObjectMeta } from '../types';

const [h, w] = ISO.A7;

export const meta: ObjectMeta = {
  kind: 'dunes',
  cluster: 'S1',
  name: { es: 'Campo de dunas', en: 'Dune field' },
  caption: { es: 'Activa el viento, mueve la piedra o rastrilla la arena.', en: 'Start the wind, move the stone or rake the sand.' },
  info: {
    what: {
      es: 'Un modelo de dunas inspirado en el de Werner. El viento mueve la arena y una piedra cambia lo que pasa a sotavento.',
      en: 'A dune model inspired by Werner\'s. Wind moves the sand and a stone changes what happens downwind.',
    },
    how: {
      es: 'Pulsa la arena para activar el viento, cambia su dirección en la rosa, arrastra la piedra o pulsa Rastrillo.',
      en: 'Click the sand to start the wind, change its direction on the compass, drag the stone or press Rake.',
    },
  },
  size: { w, h },
  scale: 'card',
  dims: [
    { kind: 'linear', from: [0, 0], to: [w, 0], offset: -5, label: '105 mm' },
    { kind: 'linear', from: [0, 0], to: [0, h], offset: 5, label: '74 mm' },
  ],
  heavy: true,
};
