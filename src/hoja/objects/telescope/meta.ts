import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'telescope',
  cluster: 'T3',
  name: { es: 'Catalejo · Cielo de Málaga', en: 'Spyglass · Málaga sky' },
  caption: {
    es: 'Mira por el catalejo para ver qué estrellas hay hoy sobre Málaga.',
    en: 'Look through the spyglass to see the real sky over Málaga right now.',
  },
  info: {
    what: {
      es: 'Como soy de Málaga, quise poner un catalejo que calcule en directo qué estrellas y constelaciones tienes encima de la ciudad ahora mismo, aunque sea de día y no se vean.',
      en: 'Since I am from Málaga, I built a spyglass that works out which stars and constellations are right over the city at this exact minute, even in broad daylight.',
    },
    how: {
      es: 'Pulsa el catalejo para abrir el ocular, arrastra para mirar alrededor, toca una estrella y juega con +1h o −1h.',
      en: 'Click the spyglass to open the eyepiece, drag to pan around, tap any star, and step time with +1h or −1h.',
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
