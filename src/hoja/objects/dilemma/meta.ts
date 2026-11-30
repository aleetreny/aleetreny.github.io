import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'dilemma',
  cluster: 'T2',
  name: { es: 'Dilema iterado', en: 'Iterated dilemma' },
  caption: { es: 'Dos palancas · juega rondas contra estrategias de Axelrod', en: 'Two levers · play rounds against Axelrod strategies' },
  info: {
    what: {
      es: 'El dilema del prisionero repetido. Traicionar gana en una sola ronda, pero al repetir la partida estrategias recíprocas como ojo por ojo superan al egoísmo.',
      en: 'The iterated prisoner’s dilemma. Defecting wins a single round, yet across repeated play reciprocal strategies like Tit-for-Tat outperform pure defection.',
    },
    how: {
      es: 'Cambia de rival en la placa superior, tira de cooperar o traicionar varias rondas seguidas y compara puntos en la cinta.',
      en: 'Switch rival on the top nameplate, pull cooperate or betray over several rounds and compare scores on the tape.',
    },
  },
  size: { w: 92, h: 68 },
  scale: 'real',
  dims: [
    { kind: 'linear', from: [0, 0], to: [92, 0], offset: -5.5, label: '92 mm' },
    { kind: 'linear', from: [92, 0], to: [92, 68], offset: -5.5, label: '68 mm' },
    { kind: 'linear', from: [0, 18.5], to: [0, 40.5], offset: 5.5, label: '22 mm' },
  ],
};
