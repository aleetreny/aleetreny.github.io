import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'calculator',
  cluster: 'T2',
  name: { es: 'Calculadora de bolsillo', en: 'Pocket calculator' },
  caption: { es: 'Calculadora de las de siempre, con luz lima y un secreto en base 13.', en: 'An everyday pocket calculator with a lime backlight and a base-13 secret.' },
  info: {
    what: {
      es: 'Quise tener una calculadora de verdad encima de la mesa, como las Braun clásicas. Y le escondí un guiño: si cuentas en base trece, 6 por 9 da exactamente 42.',
      en: 'I wanted a real calculator on the desk, like the classic Braun ones. With a hidden joke inside: switch to base thirteen and 6 times 9 comes out to 42.',
    },
    how: {
      es: 'Teclea en la pantalla o con tu teclado, pulsa B para pasar a base 13 y dale al interruptor o a L para la luz.',
      en: 'Tap the keys or use your keyboard, press B to switch to base 13, and flip the switch or press L for the light.',
    },
  },
  size: { w: 70, h: 120 },
  scale: 'real',
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [70, 0], offset: -5.5, label: '70 mm' },
    { kind: 'linear', from: [70, 0], to: [70, 120], offset: -5.5, label: '120 mm' },
    { kind: 'linear', from: [0, 18], to: [0, 40], offset: 5.5, label: '22 mm' },
  ],
};
