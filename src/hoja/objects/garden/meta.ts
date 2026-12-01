import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

const { w, h } = cardSize('A6', true);

export const meta: ObjectMeta = {
  kind: 'garden',
  cluster: 'T3',
  name: { es: 'Semillero botánico', en: 'Botanical seed tray' },
  caption: {
    es: 'Riega las seis macetas y míralas crecer con reglas sencillas.',
    en: 'Water the six pots and watch simple rules grow whole plants.',
  },
  info: {
    what: {
      es: 'Seis plantitas virtuales que crecen con dos trucos que usa la naturaleza: repetir la misma rama una y otra vez, y girar cada hoja un ángulo exacto para que ninguna tape a otra.',
      en: 'Six little virtual plants grown with two tricks nature loves: repeating the same branch over and over, and turning each new leaf by an exact angle so none shades the rest.',
    },
    how: {
      es: 'Pulsa una maceta para regarla (o usa las flechas e Intro). Pulsa W para regarlas todas y R para resembrar.',
      en: 'Click a pot to water it (or use the arrows and Enter). Press W to water them all and R to plant fresh seeds.',
    },
  },
  size: { w, h },
  scale: 'card',
  heavy: true,
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [w, 0], offset: -5.5, label: '148 mm' },
    { kind: 'linear', from: [w, 0], to: [w, h], offset: -5.5, label: '105 mm' },
  ],
};
