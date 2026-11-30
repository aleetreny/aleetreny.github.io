import type { ObjectMeta } from '../types';

/** Pocket duodecimo cloth-bound hardcover book: 102 × 148 mm closed. */
export const meta: ObjectMeta = {
  kind: 'book',
  cluster: 'T1',
  name: { es: 'Libro de tela', en: 'Cloth-bound Book' },
  caption: { es: '102 × 148 mm · tela y cinta', en: '102 × 148 mm · cloth & ribbon' },
  info: {
    what: {
      es: 'Un libro encuadernado en tela, con hojas que puedes pasar y una cinta para guardar la página en la que te quedas.',
      en: 'A cloth-bound book with pages you can turn and a ribbon that keeps your place.',
    },
    how: {
      es: 'Abre el libro, arrastra las esquinas o usa las flechas y usa la cinta para marcar una página o volver a ella.',
      en: 'Open the book, drag the corners or use the arrow keys, and use the ribbon to mark a page or return to it.',
    },
  },
  size: { w: 102, h: 148 },
  scale: 'real',
  dims: [
    { kind: 'linear', from: [0, 0], to: [102, 0], offset: -6, label: '102 mm' },
    { kind: 'linear', from: [102, 0], to: [102, 148], offset: -6, label: '148 mm' },
  ],
};
