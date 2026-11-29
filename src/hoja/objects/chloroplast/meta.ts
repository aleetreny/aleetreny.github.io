import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'chloroplast',
  cluster: 'S1',
  name: { es: 'Portaobjetos de elodea', en: 'Elodea slide' },
  caption: { es: 'Abre el ocular y ajusta la lámpara. Velocidad ilustrativa.', en: 'Open the eyepiece and adjust the lamp. Illustrative streaming speed.' },
  size: { w: 75, h: 25 },
  scale: 'real',
  dims: [
    { kind: 'linear', from: [0, 0], to: [75, 0], offset: -5, label: '75 mm' },
    { kind: 'linear', from: [0, 0], to: [0, 25], offset: 5, label: '25 mm' },
    { kind: 'linear', from: [41, 23.5], to: [63, 23.5], offset: 4, label: '22 mm' },
    { kind: 'linear', from: [63, 1.5], to: [63, 23.5], offset: -4, label: '22 mm' },
  ],
  heavy: true,
};
