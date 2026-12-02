import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'rippletank',
  cluster: 'S2',
  name: { es: 'Cubeta de ondas', en: 'Ripple tank' },
  caption: {
    es: 'Dos ondas que se cruzan crean rayas de calma y cresta; toca el agua para lanzar olas.',
    en: 'Two crossing waves carve bands of calm and crest; tap the water to launch ripples.',
  },
  info: {
    what: {
      es: 'Una cubeta resuelve la ecuación de ondas en directo. Con dos focos o doble rendija salen bandas quietas donde cresta y valle se anulan: la prueba clásica de que la luz es una onda.',
      en: 'A live 2D wave tank solving the wave equation. Two sources or a double slit carve still lines where crest cancels trough — the classic proof that light travels as a wave.',
    },
    how: {
      es: 'Pulsa o arrastra sobre el agua para crear ondas, cambia entre 2 focos, Doble rendija y 1 foco o ajusta la frecuencia.',
      en: 'Tap or drag across the water to splash ripples, switch between 2 sources, Double slit, and 1 source, or tune frequency.',
    },
  },
  size: { w: 118, h: 98 },
  scale: 'real',
  heavy: true,
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [118, 0], offset: -5.5, label: '118 mm' },
    { kind: 'linear', from: [118, 0], to: [118, 98], offset: -5.5, label: '98 mm' },
  ],
};
