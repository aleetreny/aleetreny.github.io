import type { ObjectMeta } from '../types';

export const W = 118;
export const H = 88;

export const meta: ObjectMeta = {
  kind: 'perceptron',
  cluster: 'S3',
  name: { es: 'Red neuronal viva', en: 'Living neural net' },
  caption: {
    es: 'Arrastra los puntos y mira cómo una red neuronal aprende a separarlos.',
    en: 'Drag the dots and watch a neural network learn to separate them.',
  },
  info: {
    what: {
      es: 'Una red neuronal diminuta que entrena de verdad aquí mismo. Con una neurona solo traza una recta y falla en XOR; añade más y dobla el espacio para separar cualquier patrón.',
      en: 'A real tiny neural network training live right here. One neuron only draws a straight line and fails on XOR; add hidden neurons and it bends space to separate any pattern.',
    },
    how: {
      es: 'Arrastra puntos o pulsa para añadir. Alterna 1, 3 o 6 neuronas, cambia de patrón arriba y prueba la luz UV.',
      en: 'Drag dots or click to add more. Switch between 1, 3 or 6 neurons, pick another pattern above, and try UV light.',
    },
  },
  size: { w: W, h: H },
  scale: 'real',
  heavy: true,
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [W, 0], offset: -5.5, label: `${W} mm` },
    { kind: 'linear', from: [W, 0], to: [W, H], offset: -5.5, label: `${H} mm` },
  ],
};
