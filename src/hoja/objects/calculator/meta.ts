import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'calculator',
  cluster: 'T2',
  name: { es: 'Calculadora de bolsillo', en: 'Pocket calculator' },
  caption: { es: 'Aritmética real, pantalla LCD con luz lima', en: 'Real arithmetic, seven-segment LCD with lime backlight' },
  size: { w: 70, h: 120 },
  scale: 'real',
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [70, 0], offset: -5.5, label: '70 mm' },
    { kind: 'linear', from: [70, 0], to: [70, 120], offset: -5.5, label: '120 mm' },
    { kind: 'linear', from: [0, 18], to: [0, 40], offset: 5.5, label: '22 mm' },
  ],
};
