import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

const { w, h } = cardSize('A6', false);

export const meta: ObjectMeta = {
  kind: 'flower',
  cluster: 'T3',
  name: { es: 'Pliego de herbario', en: 'Herbarium specimen' },
  caption: {
    es: 'Una jara inventada de Málaga que vuelve a abrirse al tocarla.',
    en: 'An invented Málaga rockrose that opens back up when you touch it.',
  },
  info: {
    what: {
      es: 'Me inventé una flor de herbario recogida en Málaga, mi ciudad, como las láminas antiguas de museo. Aunque esté prensada entre papeles, al tocarla recupera su volumen.',
      en: 'I invented a herbarium flower from Málaga, my hometown, styled like an old museum plate. Even though it is pressed flat, one tap lets it spring back into bloom.',
    },
    how: {
      es: 'Pulsa la lámina o dale a Intro para desplegar la flor, vuelve a pulsar para prensarla y pruébala con luz UV.',
      en: 'Click the sheet or press Enter to open the flower, click again to press it flat, and try it under UV light.',
    },
  },
  size: { w, h },
  scale: 'card',
  uv: true,
  direct: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [w, 0], offset: -5.5, label: '105 mm' },
    { kind: 'linear', from: [w, 0], to: [w, h], offset: -5.5, label: '148 mm' },
  ],
};
