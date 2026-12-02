import type { ObjectMeta } from '../types';
import { HEART_H, HEART_W } from './model';

export const meta: ObjectMeta = {
  kind: 'heart',
  cluster: 'T3',
  name: { es: 'Corazón anatómico', en: 'Anatomical heart' },
  caption: {
    es: 'Corte en tamaño real: cuatro cámaras, válvulas y pulso eléctrico.',
    en: 'True-size cutaway: four chambers, snapping valves, and live pulse.',
  },
  info: {
    what: {
      es: 'Está a tamaño real, y el tuyo late unas 100 000 veces al día. El lado derecho empuja sangre a los pulmones y el izquierdo a todo el cuerpo, sincronizados por una chispa eléctrica.',
      en: 'This heart is drawn at true size, and yours beats about 100,000 times a day. The right side pumps blood to the lungs and the left to the whole body, timed by an electrical spark.',
    },
    how: {
      es: 'Pulsa el corazón para provocar un latido, sube el ritmo de reposo a pádel y activa luz UV para ver el cableado eléctrico.',
      en: 'Click the heart to trigger a beat, slide the pace from sleep to padel sprint, and toggle UV to reveal the electrical wiring.',
    },
  },
  size: { w: HEART_W, h: HEART_H },
  scale: 'real',
  heavy: true,
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [HEART_W, 0], offset: -5.5, label: '100 mm' },
    { kind: 'linear', from: [HEART_W, 0], to: [HEART_W, HEART_H], offset: -5.5, label: '120 mm' },
  ],
};
