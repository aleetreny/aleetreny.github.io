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
  info: {
    what: {
      es: 'Una máquina de tickets que imprime preguntas para darle una vuelta a algo en lo que quizá no habías pensado.',
      en: 'A ticket dispenser that prints questions about things you might not have thought about before.',
    },
    how: {
      es: 'Gira la manivela o pulsa Espacio para imprimir una pregunta y pulsa el borde del ticket o T para arrancarlo.',
      en: 'Turn the crank or press Space to print a question, then click the ticket edge or press T to tear it off.',
    },
  },
  size: { w: WIDTH, h: HEIGHT },
  scale: 'real',
  dims: [
    { kind: 'linear', from: [0, 0], to: [WIDTH, 0], offset: -5.5, label: '86 mm' },
    { kind: 'linear', from: [86, 0], to: [86, HEIGHT], offset: -5.5, label: `${HEIGHT.toFixed(1)}\u2009mm` },
    { kind: 'linear', from: [0, 0], to: [0, BODY_H], offset: 5.5, label: '64 mm' },
  ],
};
