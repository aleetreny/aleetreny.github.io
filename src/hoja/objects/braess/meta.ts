import { bi } from '../../i18n';
import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

const size = cardSize('A6', true);

export const meta: ObjectMeta = {
  kind: 'braess',
  cluster: 'S3',
  name: bi('Paradoja de Braess', 'Braess’s paradox'),
  caption: bi('Abre el atajo gratuito y comprueba cómo se ralentiza toda la red.', 'Open the zero-cost shortcut and watch the whole network slow down.'),
  info: {
    what: {
      es: 'Con 4000 viajeros que eligen su ruta, el atajo gratuito eleva el viaje de 65 a 80 min. Con rutas coordinadas, 500 usan el atajo y la media baja a 64,69 min.',
      en: 'With 4,000 commuters choosing their own routes, a free shortcut raises travel time from 65 to 80 min. Coordinating 500 commuters onto the shortcut lowers the mean to 64.69 min.',
    },
    how: {
      es: 'Abre o cierra el atajo A→B, alterna entre equilibrio egoísta y óptimo social y varía el coste c del enlace.',
      en: 'Toggle the A→B shortcut, switch between selfish Nash and social optimum and slide the bridge cost c.',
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
