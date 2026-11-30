import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'donotpress',
  cluster: 'T2',
  name: { es: 'No pulsar', en: 'Do not press' },
  caption: { es: 'Levanta la tapa; cinco pulsaciones crecientes', en: 'Lift the lid; five escalating presses' },
  info: {
    what: {
      es: 'Un botón bajo una tapa transparente. Cada una de las cinco pulsaciones provoca un efecto distinto.',
      en: 'A button under a transparent cover. Each of its five presses produces a different effect.',
    },
    how: {
      es: 'Levanta la tapa y pulsa el botón azul hasta cinco veces. Pulsa la tapa de nuevo para cerrarla.',
      en: 'Lift the lid and press the blue button up to five times. Press the lid again to close it.',
    },
  },
  size: { w: 80, h: 80 },
  scale: 'real',
  uv: true,
  direct: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [80, 0], offset: -9.5, label: '80 mm' },
    { kind: 'linear', from: [24.5, 0], to: [55.5, 0], offset: -4.2, label: 'Ø 31 mm' },
    { kind: 'linear', from: [80, 0], to: [80, 80], offset: -5.5, label: '80 mm' },
  ],
};
