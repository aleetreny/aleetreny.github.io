import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'pendulum',
  cluster: 'S2',
  name: { es: 'Péndulo doble', en: 'Double pendulum' },
  caption: {
    es: 'Dos brazos unidos, caos puro. Dos salidas casi idénticas acaban en mundos opuestos.',
    en: 'Two hinged arms, pure chaos. Almost identical starts end up worlds apart.',
  },
  info: {
    what: {
      es: 'Un péndulo normal es predecible; cuélgale otro debajo y nace el caos. Dos péndulos que salen separados solo 0,1° se mueven igual unos segundos y luego se separan del todo.',
      en: 'One pendulum is predictable; hang a second underneath and chaos is born. Two pendulums released just 0.1° apart move as one for seconds, then veer into totally different paths.',
    },
    how: {
      es: 'Arrastra cualquier pesa y lánzala, activa el gemelo (+0,1°) para verlos divergir o pausa y reinicia abajo.',
      en: 'Drag either weight and fling it, toggle the twin (+0.1°) to watch them diverge, or pause and relaunch below.',
    },
  },
  size: { w: 96, h: 120 },
  scale: 'real',
  heavy: true,
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [96, 0], offset: -5.5, label: '96 mm' },
    { kind: 'linear', from: [96, 0], to: [96, 120], offset: -5.5, label: '120 mm' },
  ],
};
