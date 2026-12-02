import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'tuningfork',
  cluster: 'T3',
  name: { es: 'Diapasón', en: 'Tuning fork' },
  caption: {
    es: 'Golpea una rama: vibra en oposición y crea cuatro zonas de silencio alrededor.',
    en: 'Strike a prong: both swing in opposition and leave four lines of silence around them.',
  },
  info: {
    what: {
      es: 'Las dos ramas de acero vibran en oposición, lanzando un tono puro y cuatro diagonales de silencio donde las ondas se anulan. En el modo 2 aparece un punto quieto en cada rama.',
      en: 'Both steel prongs flex in opposition, radiating a pure tone and four diagonal silence lines where waves cancel. Mode 2 reveals a stationary nodal point along each prong.',
    },
    how: {
      es: 'Pulsa o arrastra una rama para golpearla, cambia entre fundamental y sobretono o activa el tono abajo.',
      en: 'Click or pluck a prong to strike it, switch between fundamental and overtone, or toggle the live tone below.',
    },
  },
  size: { w: 84, h: 132 },
  scale: 'real',
  heavy: true,
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [84, 0], offset: -5.5, label: '84 mm' },
    { kind: 'linear', from: [84, 0], to: [84, 132], offset: -5.5, label: '132 mm' },
  ],
};
