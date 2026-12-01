import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'lorenz',
  cluster: 'S2',
  name: { es: 'Taza de Lorenz', en: 'Lorenz cup' },
  caption: {
    es: 'El efecto mariposa dentro de una taza de café.',
    en: 'The butterfly effect swirling inside a coffee cup.',
  },
  info: {
    what: {
      es: 'Dos gotas empiezan casi pegadas, a una milésima de distancia, girando en la misma taza. Al principio van juntas, pero enseguida se separan por completo: eso es el caos.',
      en: 'Two specks start almost touching, one thousandth apart, swirling in the same cup. At first they travel together, then suddenly split apart completely: that is chaos.',
    },
    how: {
      es: 'Pulsa Reproducir en la taza para ver las dos rutas separarse y sigue la distancia en la gráfica de abajo.',
      en: 'Press Play on the cup to watch both paths drift apart and track the gap on the chart underneath.',
    },
  },
  size: { w: 120, h: 120 },
  scale: 'real',
  heavy: true,
  dims: [
    { kind: 'diameter', centre: [60, 60], r: 60, angle: -Math.PI / 2, label: 'Ø 120 mm' },
  ],
};
