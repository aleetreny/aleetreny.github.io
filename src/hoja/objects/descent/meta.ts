import { bi } from '../../i18n';
import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

const size = cardSize('A6', true);

export const meta: ObjectMeta = {
  kind: 'descent',
  cluster: 'S3',
  name: bi('Carrera de descenso', 'Descent race'),
  caption: bi('Elige un punto de partida para cuatro optimizadores.', 'Choose a starting point for four optimisers.'),
  info: {
    what: {
      es: 'Cuatro métodos de optimización bajan por el mismo mapa de pérdida. Sus trayectorias muestran qué cambia al añadir momento o decaimiento de pesos.',
      en: 'Four optimisation methods descend the same loss surface. Their paths show what changes when you add momentum or weight decay.',
    },
    how: {
      es: 'Marca la salida en el mapa, ajusta el paso y el decaimiento y pulsa Correr. Prueba el giro de 45° y vuelve a correr.',
      en: 'Pick a start on the map, set the step size and decay, and press Race. Try the 45° rotation and race again.',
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
