import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'harmonograph',
  cluster: 'S2',
  name: { es: 'Armonógrafo', en: 'Harmonograph' },
  caption: {
    es: 'Dos péndulos acoplados dibujan en tinta las proporciones de los acordes musicales.',
    en: 'Two coupled pendulums draw the geometry of musical chords in ink.',
  },
  info: {
    what: {
      es: 'Máquina victoriana del siglo XIX: dos péndulos oscilan a la vez en proporciones musicales (quinta 3:2, octava 2:1…) mientras el rozamiento los apaga poco a poco, tejiendo un grabado único.',
      en: 'A 19th-century Victorian drawing machine: two pendulums swing in musical ratios (fifth 3:2, octave 2:1…) as friction slowly damps them, weaving an intricate engraving.',
    },
    how: {
      es: 'Elige un intervalo musical abajo o arrastra la plumilla sobre el disco de papel para soltar un nuevo dibujo.',
      en: 'Pick a musical interval below or drag the ink stylus across the paper platter to release a fresh drawing.',
    },
  },
  size: { w: 118, h: 106 },
  scale: 'real',
  heavy: true,
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [118, 0], offset: -5.5, label: '118 mm' },
    { kind: 'linear', from: [118, 0], to: [118, 106], offset: -5.5, label: '106 mm' },
  ],
};
