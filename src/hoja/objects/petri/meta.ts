import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'petri',
  cluster: 'S1',
  name: { es: 'Placa de Petri', en: 'Petri dish' },
  caption: { es: 'Elige un preajuste Gray–Scott o deposita reactivo.', en: 'Choose a Gray–Scott preset or add reagent.' },
  info: {
    what: {
      es: 'Una placa de Petri con el modelo de reacción y difusión de Gray–Scott. Al cambiar sus parámetros aparecen manchas, rayas o laberintos.',
      en: 'A Petri dish with the Gray–Scott reaction–diffusion model. Changing its parameters produces spots, stripes or mazes.',
    },
    how: {
      es: 'Elige un preajuste en el mapa o pulsa la placa para añadir reactivo. Con el teclado, apunta con las flechas y pulsa Intro.',
      en: 'Choose a preset on the map or click the dish to add reagent. On the keyboard, aim with the arrows and press Enter.',
    },
  },
  size: { w: 90, h: 90 },
  scale: 'real',
  dims: [{ kind: 'diameter', centre: [45, 45], r: 45, angle: -Math.PI / 2, label: 'Ø 90 mm' }],
  heavy: true,
};
