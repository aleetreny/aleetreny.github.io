import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'physarum',
  cluster: 'S1',
  name: { es: 'Cultivo de Physarum', en: 'Physarum culture' },
  caption: { es: 'Deposita alimento y observa cómo se conectan los puntos.', en: 'Add food and watch paths connect the sites.' },
  size: { w: 60, h: 60 },
  scale: 'real',
  dims: [{ kind: 'diameter', centre: [30, 30], r: 30, angle: -0.47, label: 'Ø 60 mm' }],
  heavy: true,
};
