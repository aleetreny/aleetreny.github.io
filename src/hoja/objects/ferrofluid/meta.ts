import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'ferrofluid',
  cluster: 'S1',
  name: { es: 'Ferrofluido', en: 'Ferrofluid' },
  caption: { es: 'Acerca el imán al líquido negro y míralo erizarse en picos.', en: 'Bring a magnet near the black liquid and watch it sprout spikes.' },
  info: {
    what: {
      es: 'Un ferrofluido es un líquido lleno de polvillo magnético. Quieto parece tinta lisa, pero al acercar un imán la gravedad y el magnetismo pelean y salen estos picos de erizo.',
      en: 'A ferrofluid is liquid packed with microscopic magnetic dust. Left alone it looks like ink, but bring a magnet close and gravity and magnetism tug until it bristles into spikes.',
    },
    how: {
      es: 'Pasa el ratón por el plato (o usa las flechas) para acercar el imán, y pulsa para dejarlo fijo o quitarlo.',
      en: 'Move your pointer over the dish (or use the arrows) to bring the magnet close, and click to pin or remove it.',
    },
  },
  size: { w: 70, h: 70 },
  scale: 'real',
  dims: [{ kind: 'diameter', centre: [35, 35], r: 35, angle: -Math.PI / 2, label: 'Ø 70 mm' }],
  heavy: true,
};
