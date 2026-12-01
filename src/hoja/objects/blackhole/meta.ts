import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'blackhole',
  cluster: 'S2',
  name: { es: 'Lente de Schwarzschild', en: 'Schwarzschild lens' },
  caption: {
    es: 'Un agujero negro dobla la luz como una lupa gigante. Prueba con la luz UV.',
    en: 'A black hole bends starlight like a giant lens. Try it under UV light.',
  },
  info: {
    what: {
      es: 'Un agujero negro pesa tanto que curva la luz que pasa cerca, como el pie de una copa sobre un mantel a cuadros. Aquí ves cómo deforma las estrellas que hay detrás.',
      en: 'A black hole is so heavy it bends passing light, like a wine-glass stem over a checked tablecloth. Here you can watch it warp the stars behind it.',
    },
    how: {
      es: 'Mueve la sombra con el ratón o las flechas, céntrala con Inicio y enciende la luz UV para revelar el disco brillante.',
      en: 'Move the shadow with your pointer or arrows, centre it with Home, and switch on UV light to reveal the glowing disc.',
    },
  },
  size: { w: 105, h: 148 },
  scale: 'card',
  heavy: true,
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [105, 0], offset: -5, label: '105 mm' },
    { kind: 'linear', from: [105, 0], to: [105, 148], offset: -5, label: '148 mm' },
  ],
};
