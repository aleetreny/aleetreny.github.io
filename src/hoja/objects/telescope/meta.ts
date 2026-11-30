import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'telescope',
  cluster: 'T3',
  name: { es: 'Catalejo · Cielo de Málaga', en: 'Spyglass · Málaga sky' },
  caption: {
    es: 'Ocular astronómico con el cielo real sobre Málaga ahora mismo',
    en: 'Astronomical eyepiece showing the live sky over Málaga right now',
  },
  info: {
    what: {
      es: 'Un catalejo que calcula qué estrellas se ven desde Málaga según la hora. Puedes mirar el cielo de ahora o adelantar y atrasar el reloj.',
      en: 'A spyglass that calculates which stars are visible from Málaga at a given time. See the sky now or move the clock forward and back.',
    },
    how: {
      es: 'Abre el ocular, arrastra o usa las flechas para apuntar y pulsa una estrella. Usa Z para cambiar de vista y +/− para la hora.',
      en: 'Open the eyepiece, drag or use the arrows to aim, and click a star. Use Z to change view and +/− to change the time.',
    },
  },
  size: { w: 160, h: 32 },
  scale: 'real',
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 1], to: [160, 1], offset: -6, label: '160 mm' },
    { kind: 'linear', from: [0, 1], to: [0, 31], offset: 5.5, label: 'Ø 30 mm' },
    { kind: 'linear', from: [160, 6.5], to: [160, 25.5], offset: -5.5, label: 'Ø 19 mm' },
  ],
};
