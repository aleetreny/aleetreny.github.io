import { bi } from '../../i18n';
import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

const size = cardSize('A7', true);

export const meta: ObjectMeta = {
  kind: 'randomwalk',
  cluster: 'S3',
  name: bi('Paseo aleatorio', 'Random walk'),
  caption: bi('Dibuja trayectorias y compara sus extremos.', 'Draw paths and compare their endpoints.'),
  info: {
    what: {
      es: 'Un paseo aleatorio con deriva. Puedes comparar una trayectoria con el histograma de dónde acaban muchas caminatas.',
      en: 'A random walk with drift. You can compare a single path with a histogram of where many walks end up.',
    },
    how: {
      es: 'Ajusta la deriva μ y la dispersión σ, pulsa Dibujar para ver una trayectoria y Reiniciar +32 para sumar otras al histograma.',
      en: 'Adjust drift μ and spread σ, press Draw to see a path, and Reset +32 to add more walks to the histogram.',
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
