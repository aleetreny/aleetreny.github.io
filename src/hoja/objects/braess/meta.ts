import { bi } from '../../i18n';
import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

const size = cardSize('A6', true);

export const meta: ObjectMeta = {
  kind: 'braess',
  cluster: 'S3',
  name: bi('Paradoja de Braess', 'Braess’s paradox'),
  caption: bi('Abre una carretera gratis y verás cómo el atasco empeora para todos.', 'Open a free shortcut and watch traffic get slower for everyone.'),
  info: {
    what: {
      es: 'Mi paradoja favorita de tráfico: si abres un atajo gratis, los 4000 coches se lanzan por él y el viaje sube de 65 a 80 min. Si solo pasan 500, baja a 64,69 min.',
      en: 'My favourite traffic paradox: open a free shortcut, all 4,000 drivers pile in, and trips jump from 65 to 80 min. Coordinate just 500 onto it and the mean drops to 64.69 min.',
    },
    how: {
      es: 'Abre o cierra el atajo A→B, cambia entre ir cada uno a lo suyo o coordinados, y sube los minutos del puente.',
      en: 'Open or close shortcut A→B, switch between selfish drivers and coordinated ones, and slide the bridge time.',
    },
  },
  size,
  scale: 'card',
  heavy: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [size.w, 0], offset: -5, label: `${size.w} mm` },
    { kind: 'linear', from: [size.w, 0], to: [size.w, size.h], offset: -5, label: `${size.h} mm` },
  ],
};
