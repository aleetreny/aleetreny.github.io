import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'dilemma',
  cluster: 'T2',
  name: { es: 'Dilema iterado', en: 'Iterated dilemma' },
  caption: { es: '¿Colaboras o traicionas? Juega varias rondas contra cuatro personalidades.', en: 'Cooperate or betray? Play round after round against four personalities.' },
  info: {
    what: {
      es: 'En una sola jugada, hacer trampa siempre da más puntos. Pero si te vuelves a cruzar con la misma persona, la confianza suele ganar. Aquí lo pruebas con dos palancas de verdad.',
      en: 'In a single round, betraying always pays more. Play the same person again and again, though, and trust starts paying off. Test it yourself with two chunky levers.',
    },
    how: {
      es: 'Tira de Cooperar o Traicionar varias veces, mira el marcador en la cinta y cambia de rival arriba.',
      en: 'Pull Cooperate or Betray for a few rounds, watch the paper tape keep score, and switch rivals at the top.',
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
