import { bi } from '../../i18n';
import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

const size = cardSize('A7', false);

export const meta: ObjectMeta = {
  kind: 'galton',
  cluster: 'S3',
  name: bi('Tablero de Galton', 'Galton board'),
  caption: bi('Suelta bolitas entre clavos y mira cómo forman siempre una campana.', 'Drop beads through pins and watch them pile up into a bell.'),
  info: {
    what: {
      es: 'Cada bola baja chocando con diez filas de clavos: izquierda o derecha, al azar. Una sola es impredecible, pero si sueltas muchas, casi siempre acaban formando la misma campana.',
      en: 'Each bead bounces past ten rows of pins, going left or right at random. One bead is unpredictable, yet drop a handful and they almost always stack into the same bell shape.',
    },
    how: {
      es: 'Pulsa +25 para soltar bolas, inclina la balanza con el deslizador para mover la campana y pulsa ↺ para vaciar.',
      en: 'Press +25 to drop beads, slide the tilt to shift the bell left or right, and hit ↺ to empty the bins.',
    },
  },
  size,
  scale: 'card',
  heavy: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [size.w, 0], offset: -4.5, label: `${size.w} mm` },
    { kind: 'linear', from: [size.w, 0], to: [size.w, size.h], offset: -4.5, label: `${size.h} mm` },
  ],
};
