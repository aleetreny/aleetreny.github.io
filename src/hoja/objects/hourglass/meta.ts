import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'hourglass',
  cluster: 'T2',
  name: { es: 'Reloj de arena', en: 'Hourglass' },
  caption: { es: 'Un minuto en granitos de tinta. Dale la vuelta cuando quieras.', en: 'One minute in tiny ink grains. Flip it whenever you like.' },
  info: {
    what: {
      es: 'Lo bonito de un reloj de arena es que, al contrario que el agua, los granos siempre caen al mismo ritmo da igual cuánta arena quede arriba. Este mide exactamente 60 s.',
      en: 'Unlike water, sand drains through a narrow neck at a steady pace no matter how full the top bulb is. This one measures out a calm, exact 60 s.',
    },
    how: {
      es: 'Pulsa el reloj o Espacio para darle la vuelta y mira la cuenta abajo. Si lo agitas rápido pasa algo raro.',
      en: 'Click the hourglass or press Space to flip it and watch the timer below. Shake your cursor fast for a surprise.',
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
