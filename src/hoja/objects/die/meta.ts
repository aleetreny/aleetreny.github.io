import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'die',
  cluster: 'T2',
  name: { es: 'Dado de decisión', en: 'Decision die' },
  caption: { es: 'Tíralo; sugiere una cara sin moverte', en: 'Roll it; suggests a face without moving you' },
  info: {
    what: {
      es: 'Un dado de 16 mm que elige al azar un tema del portfolio. La cara que sale te sugiere por dónde seguir.',
      en: 'A 16 mm die that picks a portfolio topic at random. The face it lands on suggests where to go next.',
    },
    how: {
      es: 'Tira el dado y, si te apetece seguir la sugerencia, pulsa el botón que aparece al lado.',
      en: 'Roll the die and, if you want to follow its suggestion, press the button that appears beside it.',
    },
  },
  size: { w: 52, h: 36 },
  scale: 'real',
  dims: [
    { kind: 'linear', from: [0, 0], to: [52, 0], offset: -5.5, label: '52 mm' },
    { kind: 'linear', from: [52, 0], to: [52, 36], offset: -5.5, label: '36 mm' },
    { kind: 'linear', from: [18, 10], to: [34, 10], offset: -3.2, label: '16 mm' },
  ],
};
