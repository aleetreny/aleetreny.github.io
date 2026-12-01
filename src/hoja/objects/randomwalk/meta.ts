import { bi } from '../../i18n';
import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

const size = cardSize('A7', true);

export const meta: ObjectMeta = {
  kind: 'randomwalk',
  cluster: 'S3',
  name: bi('Paseo aleatorio', 'Random walk'),
  caption: bi('Da pasos al azar arriba o abajo y mira dónde acaban muchos paseos.', 'Take random steps up or down and see where dozens of walks land.'),
  info: {
    what: {
      es: 'Imagina andar lanzando una moneda en cada paso para subir o bajar, con un poco de viento a favor. Cada ruta es un garabato distinto, pero el conjunto forma una campana limpia.',
      en: 'Picture flipping a coin at every step to go up or down, with a gentle breeze nudging you. Each walk is a wild scribble, yet dozens together stack into a tidy bell.',
    },
    how: {
      es: 'Mueve el empuje μ y el tamaño del paso σ, pulsa Dibujar para ver una ruta y Reiniciar +32 para sumar muchas.',
      en: 'Slide the nudge μ and step size σ, press Draw to trace one walk, and Reset +32 to pile dozens onto the chart.',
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
