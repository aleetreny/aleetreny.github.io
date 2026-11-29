import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'ferrofluid',
  cluster: 'S1',
  name: { es: 'Ferrofluido', en: 'Ferrofluid' },
  caption: { es: 'Acerca el imán para levantar la red de picos.', en: 'Bring the magnet close to raise the spike lattice.' },
  size: { w: 70, h: 70 },
  scale: 'real',
  dims: [{ kind: 'diameter', centre: [35, 35], r: 35, angle: -0.57, label: 'Ø 70 mm' }],
  heavy: true,
};
