import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'petri',
  cluster: 'S1',
  name: { es: 'Placa de Petri', en: 'Petri dish' },
  caption: { es: 'Elige un régimen o deposita reactivo.', en: 'Choose a regime or add reagent.' },
  size: { w: 90, h: 90 },
  scale: 'real',
  dims: [{ kind: 'diameter', centre: [45, 45], r: 45, angle: -0.57, label: 'Ø 90 mm' }],
  heavy: true,
};
