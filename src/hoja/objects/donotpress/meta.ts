import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'donotpress',
  cluster: 'T2',
  name: { es: 'No pulsar', en: 'Do not press' },
  caption: { es: 'Levanta la tapa; cinco pulsaciones crecientes', en: 'Lift the lid; five escalating presses' },
  size: { w: 80, h: 80 },
  scale: 'real',
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [80, 0], offset: -5.5, label: '80 mm' },
    { kind: 'linear', from: [80, 0], to: [80, 80], offset: -5.5, label: '80 mm' },
    { kind: 'diameter', centre: [40, 41], r: 15.5, angle: -0.62, label: 'Ø 31 mm' },
  ],
};
