import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'curiosity',
  cluster: 'T2',
  name: { es: 'Máquina de curiosidad', en: 'Curiosity dispenser' },
  caption: { es: 'Gira la manivela; imprime y arranca un ticket', en: 'Turn the crank; prints a tear-off ticket' },
  size: { w: 86, h: 112 },
  scale: 'real',
  dims: [
    { kind: 'linear', from: [0, 0], to: [86, 0], offset: -5.5, label: '86 mm' },
    { kind: 'linear', from: [86, 0], to: [86, 112], offset: -5.5, label: '112 mm' },
    { kind: 'linear', from: [0, 0], to: [0, 64], offset: 5.5, label: '64 mm' },
  ],
};
