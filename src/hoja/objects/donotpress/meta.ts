import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'donotpress',
  cluster: 'T2',
  name: { es: 'No pulsar', en: 'Do not press' },
  caption: { es: 'Pone bien claro que no lo pulses. A ver cuánto aguantas.', en: 'It clearly says do not press. Let’s see how long you last.' },
  info: {
    what: {
      es: 'Puse un botón de emergencia con tapa de plástico y un cartel enorme de «NO PULSAR» justo porque sé que nadie se resiste. Si insistes cinco veces, pasan cosas.',
      en: 'I put an emergency button under a clear safety lid with a huge "DO NOT PRESS" sign because I know nobody can resist. Push your luck five times and see what happens.',
    },
    how: {
      es: 'Levanta la tapa transparente y pulsa el botón azul hasta cinco veces. Vuelve a tocar la tapa para cerrarla.',
      en: 'Flip up the clear cover and press the blue button up to five times. Click the cover again to shut it.',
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
