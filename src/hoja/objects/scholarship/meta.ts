import type { ObjectMeta } from '../types';

/** ISO C6 envelope (162 × 114 mm) with ultramarine sealing wax and tri-fold scholarship letters. */
export const meta: ObjectMeta = {
  kind: 'scholarship',
  cluster: 'T1',
  name: { es: 'Sobre de becas', en: 'Scholarship Envelope' },
  caption: { es: 'C6 · lacre y pliego en tres', en: 'C6 · wax seal & tri-fold letter' },
  info: {
    what: {
      es: 'Un sobre de becas C6 con una carta en tres pliegues y las fichas de las becas Kareema y Fundación Telefónica.',
      en: 'A C6 scholarship envelope with a trifold letter and cards for the Kareema and Fundación Telefónica awards.',
    },
    how: {
      es: 'Pulsa el lacre para abrir el sobre, elige una ficha para leerla y pulsa Esc para volver a doblar la carta.',
      en: 'Press the seal to open the envelope, select a card to read it and press Esc to fold the letter again.',
    },
  },
  size: { w: 162, h: 114 },
  scale: 'real',
  dims: [
    { kind: 'linear', from: [0, 0], to: [162, 0], offset: -6, label: '162 mm (C6)' },
    { kind: 'linear', from: [162, 0], to: [162, 114], offset: -6, label: '114 mm' },
  ],
};
