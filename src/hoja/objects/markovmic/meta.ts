import type { ObjectMeta } from '../types';

export const W = 84;
export const H = 132;

export const meta: ObjectMeta = {
  kind: 'markovmic',
  cluster: 'T2',
  name: { es: 'Micrófono de Markov', en: 'Markov studio mic' },
  caption: {
    es: 'Improvisa frases de «Un Poco Absurdo» eligiendo cada palabra al azar según la anterior.',
    en: 'Improvises lines for «Un Poco Absurdo» by rolling each next word from the last.',
  },
  info: {
    what: {
      es: 'En mi podcast «Un Poco Absurdo» improvisaba sobre física, IA y sociedad. Una cadena de Markov hace lo mismo en miniatura: calcula qué palabra toca seguir y lanza un dado ponderado.',
      en: 'On my podcast «Un Poco Absurdo» I improvised on physics, AI and society. A Markov chain does the same in miniature: it scores candidate next words and rolls a weighted die.',
    },
    how: {
      es: 'Pulsa ON AIR para improvisar, cambia memoria (k=1 o k=2) y sube la temperatura T para volverlo más absurdo.',
      en: 'Press ON AIR to improvise, switch memory (k=1 or k=2), and raise temperature T to crank up the absurdity.',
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
