import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'hourglass',
  cluster: 'T2',
  name: { es: 'Reloj de arena', en: 'Hourglass' },
  caption: { es: 'Voltéalo; flujo de Beverloo en 60 s', en: 'Turn it over; 60 s Beverloo granular flow' },
  info: {
    what: {
      es: 'Un reloj de arena de un minuto. La ley de Beverloo relaciona el flujo de granos con el tamaño de la abertura.',
      en: 'A one-minute hourglass. Beverloo’s law relates the flow of grains to the size of the opening.',
    },
    how: {
      es: 'Pulsa el reloj o Espacio para darle la vuelta y mira el tiempo que queda en la escala.',
      en: 'Click the hourglass or press Space to turn it over, then check the scale for the time remaining.',
    },
  },
  size: { w: 60, h: 120 },
  scale: 'real',
  heavy: true,
  direct: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [60, 0], offset: -9.5, label: '60 mm' },
    { kind: 'linear', from: [10.5, 0], to: [49.5, 0], offset: -4.2, label: 'Ø 39 mm' },
    { kind: 'linear', from: [60, 0], to: [60, 120], offset: -5.5, label: '120 mm' },
  ],
};
