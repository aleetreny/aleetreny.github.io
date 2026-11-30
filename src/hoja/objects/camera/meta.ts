import type { ObjectMeta } from '../types';

/** Original instant-film camera seen from above (108 × 118 mm), ejecting 88 × 107 mm prints. */
export const meta: ObjectMeta = {
  kind: 'camera',
  cluster: 'T1',
  name: { es: 'Cámara instantánea', en: 'Instant Camera' },
  caption: { es: '88 × 107 mm · revela en 8 s', en: '88 × 107 mm · develops in 8 s' },
  info: {
    what: {
      es: 'Una cámara instantánea que saca una copia de lo que hay en la mesa. La imagen tarda ocho segundos en revelarse.',
      en: 'An instant camera that prints a view of the table. The picture takes eight seconds to develop.',
    },
    how: {
      es: 'Pulsa el obturador o Intro, deja que se revele la copia y pulsa la foto para seleccionarla o × para retirarla.',
      en: 'Press the shutter or Enter, let the print develop and click it to select it or × to discard it.',
    },
  },
  size: { w: 108, h: 118 },
  scale: 'real',
  dims: [
    { kind: 'linear', from: [0, 0], to: [108, 0], offset: -6, label: '108 mm' },
    { kind: 'linear', from: [0, 118], to: [0, 0], offset: -6, label: '118 mm' },
  ],
};
