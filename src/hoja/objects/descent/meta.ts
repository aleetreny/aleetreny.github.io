import { bi } from '../../i18n';
import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

const size = cardSize('A6', true);

export const meta: ObjectMeta = {
  kind: 'descent',
  cluster: 'S3',
  name: bi('Carrera de descenso', 'Descent race'),
  caption: bi('Cuatro corredores buscan el punto más bajo de un valle a ciegas.', 'Four runners race to the bottom of a foggy valley.'),
  info: {
    what: {
      es: 'Entrenar una IA se parece a bajar una montaña con niebla buscando el valle más hondo. Aquí cuatro estrategias bajan juntas: unas cogen carrerilla y otras se quedan atrapadas.',
      en: 'Training an AI is like walking down a foggy mountain looking for the lowest valley. Here four methods race together: some build momentum while others get stuck in a trap.',
    },
    how: {
      es: 'Toca el mapa para elegir la salida, ajusta los deslizadores y pulsa Correr. Prueba a girar el valle 45°.',
      en: 'Click the map to pick a start, tweak the sliders and press Race. Try rotating the valley 45° too.',
    },
  },
  size,
  scale: 'card',
  heavy: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [size.w, 0], offset: -4, label: `${size.w} mm` },
    { kind: 'linear', from: [0, size.h], to: [0, 0], offset: -4, label: `${size.h} mm` },
  ],
};
