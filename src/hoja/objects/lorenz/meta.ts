import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'lorenz',
  cluster: 'S2',
  name: { es: 'Taza de Lorenz', en: 'Lorenz cup' },
  caption: {
    es: 'Sigue dos trayectorias que parten a una milésima de distancia.',
    en: 'Follow two trajectories that start one thousandth apart.',
  },
  info: {
    what: {
      es: 'Dos trayectorias del sistema de Lorenz empiezan a una milésima de distancia. La gráfica muestra cómo crece esa pequeña diferencia.',
      en: 'Two trajectories in the Lorenz system start one thousandth apart. The graph shows how that small difference grows.',
    },
    how: {
      es: 'Pulsa el botón de la taza para seguir las dos trayectorias y mira cómo cambia la distancia entre ellas.',
      en: 'Press the button on the cup to follow both trajectories and watch the distance between them change.',
    },
  },
  size: { w: 120, h: 120 },
  scale: 'real',
  heavy: true,
  dims: [
    { kind: 'diameter', centre: [60, 60], r: 60, angle: -Math.PI / 2, label: 'Ø 120 mm' },
  ],
};
