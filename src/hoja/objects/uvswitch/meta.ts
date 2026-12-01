import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'uvswitch',
  cluster: 'T3',
  name: { es: 'Interruptor UV', en: 'UV switch' },
  caption: {
    es: 'Un interruptor de luz ultravioleta que saca a la luz secretos en la mesa.',
    en: 'A 365 nm UV light switch that reveals hidden ink across the table.',
  },
  info: {
    what: {
      es: 'Un interruptor de pared de los de toda la vida, pero conectado a una lámpara ultravioleta de 365 nm. Enciéndelo y verás aparecer tinta oculta repartida por la hoja y los objetos.',
      en: 'An ordinary wall switch wired to a 365 nm ultraviolet lamp. Flip it on and hidden UV ink starts glowing across the sheet and several objects on the table.',
    },
    how: {
      es: 'Pulsa o arrastra el interruptor arriba y abajo para cambiar entre luz de día y luz UV.',
      en: 'Click or drag the rocker up and down to switch between daylight and UV light.',
    },
  },
  size: { w: 86, h: 86 },
  scale: 'real',
  uv: true,
  direct: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [86, 0], offset: -9, label: '86 mm' },
    { kind: 'linear', from: [13, 0], to: [73, 0], offset: -4, label: '60 mm' },
    { kind: 'linear', from: [86, 0], to: [86, 86], offset: -5.5, label: '86 mm' },
  ],
};
