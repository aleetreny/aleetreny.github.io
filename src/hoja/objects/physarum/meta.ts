import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'physarum',
  cluster: 'S1',
  name: { es: 'Cultivo de Physarum', en: 'Physarum culture' },
  caption: { es: 'Añade alimento al modelo de agentes inspirado en Jones.', en: 'Add food to the Jones-inspired agent model.' },
  size: { w: 60, h: 60 },
  scale: 'real',
  dims: [{ kind: 'diameter', centre: [30, 30], r: 30, angle: -0.47, label: 'Ø 60 mm' }],
  heavy: true,
};
