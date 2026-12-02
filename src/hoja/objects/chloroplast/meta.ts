import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'chloroplast',
  cluster: 'S1',
  name: { es: 'Portaobjetos de elodea', en: 'Elodea slide' },
  caption: { es: 'Asómate al microscopio y sube la lámpara para ver correr la hoja por dentro.', en: 'Peek through the eyepiece and turn up the lamp to see the leaf come alive.' },
  info: {
    what: {
      es: 'Esta hoja de agua parece quieta, pero por dentro es una autopista: las células mueven sus granitos de clorofila en círculo para repartir la luz. Más lámpara, más rápido corren.',
      en: 'This water-plant leaf looks still, but inside it is a racetrack: tiny green packets circle each cell to catch the light. Turn up the lamp and they brighten and speed up.',
    },
    how: {
      es: 'Pulsa el cristal de la hoja para abrir el ocular y mueve el deslizador de la lámpara. Si ves Avanzar, púlsalo.',
      en: 'Click the coverslip on the slide to open the eyepiece and drag the lamp slider. If Step appears, press it.',
    },
  },
  size: { w: 75, h: 25 },
  scale: 'real',
  dims: [
    { kind: 'linear', from: [0, 0], to: [75, 0], offset: -9.5, label: '75 mm' },
    { kind: 'linear', from: [0, 0], to: [0, 25], offset: 5, label: '25 mm' },
    { kind: 'linear', from: [41, 0], to: [63, 0], offset: -4.2, label: '22 mm' },
    { kind: 'linear', from: [75, 1.5], to: [75, 23.5], offset: -4, label: '22 mm' },
  ],
  heavy: true,
};
