import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'arcade',
  cluster: 'T3',
  name: { es: 'Consola orbital SONDA-06', en: 'SONDA-06 orbital handheld' },
  caption: {
    es: 'Sonda en gravedad newtoniana · recoge muestras para combustible',
    en: 'Probe in Newtonian gravity · collect samples for fuel',
  },
  size: { w: 74, h: 120 },
  scale: 'real',
  heavy: true,
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [74, 0], offset: -5.5, label: '74 mm' },
    { kind: 'linear', from: [74, 0], to: [74, 120], offset: -5.5, label: '120 mm' },
    { kind: 'diameter', centre: [23, 95], r: 14, angle: -Math.PI / 4, label: 'Ø 28 mm' },
  ],
};
