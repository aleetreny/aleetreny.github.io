import type { ObjectMeta } from '../types';

export const BODY_W = 72;
export const BODY_H = 64;
export const LEADER_H = 9.8;
export const SLOT_OVERLAP = 0.6;
const WIDTH = 86;
const HEIGHT = BODY_H + LEADER_H - SLOT_OVERLAP;

export const meta: ObjectMeta = {
  kind: 'curiosity',
  cluster: 'T2',
  name: { es: 'Máquina de curiosidad', en: 'Curiosity dispenser' },
  caption: { es: 'Gira la manivela; imprime y arranca un ticket', en: 'Turn the crank; prints a tear-off ticket' },
  size: { w: WIDTH, h: HEIGHT },
  scale: 'real',
  dims: [
    { kind: 'linear', from: [0, 0], to: [WIDTH, 0], offset: -5.5, label: '86 mm' },
    { kind: 'linear', from: [86, 0], to: [86, HEIGHT], offset: -5.5, label: `${HEIGHT.toFixed(1)}\u2009mm` },
    { kind: 'linear', from: [0, 0], to: [0, BODY_H], offset: 5.5, label: '64 mm' },
  ],
};
