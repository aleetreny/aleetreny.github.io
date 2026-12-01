import { ISO } from '../../tokens';
import type { ObjectMeta } from '../types';

const [h, w] = ISO.A7;

export const meta: ObjectMeta = {
  kind: 'dunes',
  cluster: 'S1',
  name: { es: 'Campo de dunas', en: 'Dune field' },
  caption: { es: 'Sopla viento sobre arena virtual y pon una piedra en medio.', en: 'Blow wind across virtual sand and drop a stone in its way.' },
  info: {
    what: {
      es: 'Las dunas del desierto no las moldea nadie: bastan granos de arena saltando con el viento y resbalando por la ladera. Pon una piedra delante y verás cómo cambia el paisaje.',
      en: 'Nobody sculpts desert dunes: grains just hop in the wind and slide down steep slopes. Drop a stone in the wind’s path and watch the sand reshape itself behind it.',
    },
    how: {
      es: 'Pulsa la arena para activar el viento, gira la brújula, arrastra la piedra o dale a Rastrillo para alisar.',
      en: 'Click the sand to start the wind, turn the compass, drag the stone around, or hit Rake to smooth it flat.',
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
