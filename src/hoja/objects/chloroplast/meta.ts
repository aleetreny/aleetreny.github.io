import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'chloroplast',
  cluster: 'S1',
  name: { es: 'Portaobjetos de elodea', en: 'Elodea slide' },
  caption: { es: 'Abre el ocular y ajusta la lámpara. Velocidad ilustrativa.', en: 'Open the eyepiece and adjust the lamp. Illustrative streaming speed.' },
  info: {
    what: {
      es: 'El ocular simula la corriente de citoplasma que arrastra los cloroplastos por las células de elodea. El efecto de la lámpara es ilustrativo.',
      en: 'The eyepiece simulates the cytoplasmic flow that carries chloroplasts around Elodea cells. The effect of the lamp is illustrative.',
    },
    how: {
      es: 'Abre el ocular, ajusta la lámpara con el deslizador y, si ves Avanzar, púlsalo para mover los cloroplastos.',
      en: 'Open the eyepiece, adjust the lamp with the slider and, if Step is visible, press it to move the chloroplasts.',
    },
  },
  size: { w: 75, h: 25 },
  scale: 'real',
  dims: [
    { kind: 'linear', from: [0, 0], to: [75, 0], offset: -5, label: '75 mm' },
    { kind: 'linear', from: [0, 0], to: [0, 25], offset: 5, label: '25 mm' },
    { kind: 'linear', from: [41, 25], to: [63, 25], offset: 4, label: '22 mm' },
    { kind: 'linear', from: [75, 1.5], to: [75, 23.5], offset: -4, label: '22 mm' },
  ],
  heavy: true,
};
