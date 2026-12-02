import type { ObjectMeta } from '../types';
import { HAND_H, HAND_W } from './model';

export const meta: ObjectMeta = {
  kind: 'hand',
  cluster: 'T3',
  name: { es: 'Mano y tendones', en: 'Hand & tendons' },
  caption: {
    es: '27 huesos sin músculos en los dedos: tira de los cables y ciérrala.',
    en: '27 bones with zero finger muscles: pull the wrist cables to curl them.',
  },
  info: {
    what: {
      es: 'En tus dedos no hay músculos, solo 27 huesos movidos por tendones que llegan desde el antebrazo por el túnel carpiano. Como una marioneta anatómica a tamaño real.',
      en: 'Your fingers hold zero muscles—just 27 bones pulled by forearm tendons routed through the carpal tunnel. A true-size anatomical marionette.',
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
