import type { ObjectMeta } from '../types';
import { HAND_H, HAND_W } from './model';

export const meta: ObjectMeta = {
  kind: 'hand',
  cluster: 'T3',
  name: { es: 'Mano y tendones', en: 'Hand & tendons' },
  caption: {
    es: '27 huesos y ni un músculo en los dedos: tira de los tendones y ciérrala.',
    en: '27 bones and not one muscle in the fingers: pull the tendons to close it.',
  },
  info: {
    what: {
      es: 'La mano tiene 27 huesos, pero en los dedos no hay ni un músculo: los mueven tendones que vienen del antebrazo y pasan por el túnel carpiano. Es una marioneta, y está a tamaño real.',
      en: 'The hand has 27 bones, yet the fingers hold not a single muscle: tendons from the forearm pull them through the carpal tunnel. It is a puppet, drawn at true size.',
    },
    how: {
      es: 'Pulsa cualquier dedo para flexionarlo, cambia de gesto en la muñeca y prueba la luz UV para ver el nervio mediano.',
      en: 'Click any finger to flex its tendon, switch hand poses at the wrist, and toggle UV light to illuminate the median nerve.',
    },
  },
  size: { w: HAND_W, h: HAND_H },
  scale: 'real',
  heavy: false,
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [HAND_W, 0], offset: -5.5, label: '105 mm' },
    { kind: 'linear', from: [HAND_W, 0], to: [HAND_W, HAND_H], offset: -5.5, label: '150 mm' },
  ],
};
