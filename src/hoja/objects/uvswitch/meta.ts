import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'uvswitch',
  cluster: 'T3',
  name: { es: 'Interruptor UV', en: 'UV switch' },
  caption: {
    es: 'Placa europea 86 × 86 mm · 365 nm, cambia la luz de la mesa',
    en: 'European 86 × 86 mm plate · 365 nm, switches table light',
  },
  size: { w: 86, h: 86 },
  scale: 'real',
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [86, 0], offset: -9, label: '86 mm' },
    { kind: 'linear', from: [13, 0], to: [73, 0], offset: -4, label: '60 mm' },
    { kind: 'linear', from: [86, 0], to: [86, 86], offset: -5.5, label: '86 mm' },
  ],
};
