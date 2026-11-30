import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'arcade',
  cluster: 'T3',
  name: { es: 'Consola orbital SONDA-06', en: 'SONDA-06 orbital handheld' },
  caption: {
    es: 'Sonda en gravedad newtoniana · recoge muestras para combustible',
    en: 'Probe in Newtonian gravity · collect samples for fuel',
  },
  info: {
    what: {
      es: 'En SONDA-06 pilotas una sonda en un campo de gravedad newtoniana. Recoger muestras te devuelve combustible.',
      en: 'In SONDA-06 you pilot a probe through a Newtonian gravity field. Collecting samples replenishes your fuel.',
    },
    how: {
      es: 'Pulsa START, dirige el empuje con la cruceta, la pantalla o las flechas y frena con Espacio. Pulsa P para pausar.',
      en: 'Press START, steer with the pad, screen or arrows, and brake with Space. Press P to pause.',
    },
  },
  size: { w: 74, h: 120 },
  scale: 'real',
  heavy: true,
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [74, 0], offset: -9, label: '74 mm' },
    { kind: 'linear', from: [6, 0], to: [68, 0], offset: -4, label: '62 mm' },
    { kind: 'linear', from: [74, 0], to: [74, 120], offset: -5.5, label: '120 mm' },
  ],
};
