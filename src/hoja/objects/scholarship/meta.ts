import type { ObjectMeta } from '../types';

/** ISO C6 envelope (162 × 114 mm) with ultramarine sealing wax and tri-fold scholarship letters. */
export const meta: ObjectMeta = {
  kind: 'scholarship',
  cluster: 'T1',
  name: { es: 'Sobre de becas', en: 'Scholarship Envelope' },
  caption: { es: 'C6 · lacre y pliego en tres', en: 'C6 · wax seal & tri-fold letter' },
  size: { w: 162, h: 114 },
  scale: 'real',
  dims: [
    { kind: 'linear', from: [0, 0], to: [162, 0], offset: -6, label: '162 mm (C6)' },
    { kind: 'linear', from: [162, 0], to: [162, 114], offset: -6, label: '114 mm' },
  ],
};
