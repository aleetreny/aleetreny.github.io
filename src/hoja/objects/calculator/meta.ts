import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'calculator',
  cluster: 'T2',
  name: { es: 'Calculadora de bolsillo', en: 'Pocket calculator' },
  caption: { es: 'Aritmética real, pantalla LCD con luz lima', en: 'Real arithmetic, seven-segment LCD with lime backlight' },
  info: {
    what: {
      es: 'Una calculadora de bolsillo con pantalla de siete segmentos. También puedes hacer las cuentas en base trece.',
      en: 'A pocket calculator with a seven-segment display. You can also do arithmetic in base thirteen.',
    },
    how: {
      es: 'Haz cuentas con las teclas o el teclado, pulsa B para cambiar de base y usa el interruptor o L para encender la pantalla.',
      en: 'Use the keys or your keyboard to calculate, press B to switch base and use the switch or L to light the display.',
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
