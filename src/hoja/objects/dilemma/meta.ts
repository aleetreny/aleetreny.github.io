import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'dilemma',
  cluster: 'T2',
  name: { es: 'Dos palancas', en: 'Two levers' },
  caption: { es: 'Elige una; el trinquete fija la decisión', en: 'Pick one; the detent locks your decision' },
  info: {
    what: {
      es: 'Dos palancas para el dilema del prisionero. Tu decisión y la de la otra parte determinan el resultado que muestra la máquina.',
      en: 'Two levers for the prisoner\'s dilemma. Your choice and the other player\'s choice determine the outcome the machine shows.',
    },
    how: {
      es: 'Pulsa o tira de la palanca de colaborar o traicionar y pulsa Rearmar para elegir de nuevo.',
      en: 'Click or pull the cooperate or betray lever, then press Re-arm to choose again.',
    },
  },
  size: { w: 92, h: 68 },
  scale: 'real',
  dims: [
    { kind: 'linear', from: [0, 0], to: [92, 0], offset: -5.5, label: '92 mm' },
    { kind: 'linear', from: [92, 0], to: [92, 68], offset: -5.5, label: '68 mm' },
    { kind: 'linear', from: [0, 18.5], to: [0, 40.5], offset: 5.5, label: '22 mm' },
  ],
};
