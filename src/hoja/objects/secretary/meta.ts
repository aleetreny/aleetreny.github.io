import type { ObjectMeta } from '../types';

export const W = 136;
export const H = 92;

export const meta: ObjectMeta = {
  kind: 'secretary',
  cluster: 'S3',
  name: { es: 'Regla del 37 %', en: 'The 37% rule' },
  caption: {
    es: 'Elige la mejor carta sin volver atrás: deja pasar el 37 % y quédate con la primera que las supere.',
    en: 'Pick the best card with no going back: let 37% pass, then take the first one that beats them.',
  },
  info: {
    what: {
      es: 'Ves 20 cartas una a una sin poder volver atrás. Si descartas el primer 37 % (1/e) para calibrar y eliges la primera que las supere, das con la n.º 1 más veces que con cualquier otra regla.',
      en: 'You see 20 hidden cards one by one with no going back. Reject the first 37% (1/e) to calibrate, then take the next leader: no other rule catches #1 more often.',
    },
    how: {
      es: 'Pulsa Pasar o Elegir para jugar tú, o mueve el corte r en la gráfica derecha y simula ×500 rondas para ver el pico 1/e.',
      en: 'Press Pass or Pick to play yourself, or adjust cutoff r on the right chart and run ×500 rounds to see the 1/e peak.',
    },
  },
  size: { w: W, h: H },
  scale: 'real',
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [W, 0], offset: -5.5, label: `${W} mm` },
    { kind: 'linear', from: [W, 0], to: [W, H], offset: -5.5, label: `${H} mm` },
  ],
};
