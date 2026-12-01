import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'epicycles',
  cluster: 'S2',
  name: { es: 'Epiciclos de Fourier', en: 'Fourier epicycles' },
  caption: {
    es: 'Dibuja lo que quieras y deja que unos círculos girando lo calquen.',
    en: 'Sketch any loop and watch spinning circles trace it back.',
  },
  info: {
    what: {
      es: 'Cualquier dibujo cerrado, por raro que sea, se puede trazar encadenando ruedas que giran unas sobre otras, como un reloj mecánico. Cuantas más ruedas añadas, mejor clava la forma.',
      en: 'Any closed doodle, no matter how quirky, can be drawn by chaining spinning wheels on top of each other like clockwork. The more wheels you add, the closer they trace it.',
    },
    how: {
      es: 'Dibuja un trazo cerrado dentro del disco o cambia de figura, sube el número de ruedas K y pulsa Pausa.',
      en: 'Sketch a closed loop inside the dial or switch shapes, slide the wheel count K up and down, and press Pause.',
    },
  },
  size: { w: 120, h: 120 },
  scale: 'real',
  heavy: true,
  dims: [
    { kind: 'diameter', centre: [60, 60], r: 60, angle: -Math.PI / 2, label: 'Ø 120 mm' },
  ],
};
