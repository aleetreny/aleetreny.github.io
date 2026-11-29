import type { ObjectMeta } from '../types';

/** Pocket duodecimo cloth-bound hardcover book: 102 × 148 mm closed. */
export const meta: ObjectMeta = {
  kind: 'book',
  cluster: 'T1',
  name: { es: 'Libro de tela', en: 'Cloth-bound Book' },
  caption: { es: '102 × 148 mm · tela y cinta', en: '102 × 148 mm · cloth & ribbon' },
  size: { w: 102, h: 148 },
  scale: 'real',
  dims: [
    { kind: 'linear', from: [0, 0], to: [102, 0], offset: -6, label: '102 mm' },
    { kind: 'linear', from: [102, 0], to: [102, 148], offset: -6, label: '148 mm' },
  ],
};
