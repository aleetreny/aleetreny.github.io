import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

const { w, h } = cardSize('A6', true);

export const meta: ObjectMeta = {
  kind: 'eye',
  cluster: 'T3',
  name: { es: 'Óptica del ojo', en: 'Human eye optics' },
  caption: {
    es: 'Enfoca el cristalino, prueba gafas y descubre tu punto ciego.',
    en: 'Flex the lens, try glasses on, and find your own blind spot.',
  },
  info: {
    what: {
      es: 'Tu cristalino se abomba para enfocar en la retina, pero cada ojo tiene un hueco sin sensores donde sale el nervio óptico y tu cerebro lo rellena sin que te enteres.',
      en: 'Your elastic lens bends to focus light on the retina—yet every eye has a sensorless gap where the optic nerve exits, seamlessly painted over by your brain.',
    },
    how: {
      es: 'Mueve el objeto o cambia a Miopía, pon gafas y entra en Punto ciego para hacer desaparecer un punto con tu propio ojo.',
      en: 'Slide object distance or switch to Myopia, snap on glasses, then open Blind Spot to make a real dot vanish in your eye.',
    },
  },
  size: { w, h },
  scale: 'card',
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [w, 0], offset: -5.5, label: '148 mm' },
    { kind: 'linear', from: [w, 0], to: [w, h], offset: -5.5, label: '105 mm' },
  ],
};
