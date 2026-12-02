import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'fluorite',
  cluster: 'T3',
  name: { es: 'Cristal de fluorita', en: 'Fluorite specimen' },
  caption: {
    es: 'Gira el cristal, pártelo en octaedro y enciende la luz UV.',
    en: 'Rotate the crystal, cleave it into an octahedron, and switch on UV light.',
  },
  info: {
    what: {
      es: 'La fluorita puede crecer en cubos. Si se parte por sus planos de exfoliación, puede quedar un octaedro. Algunas muestras brillan bajo UV por impurezas como el europio.',
      en: 'Fluorite can grow in cubes. It can split along cleavage planes to leave an octahedron. Some samples glow under UV because of impurities such as europium.',
    },
    how: {
      es: 'Gira el cristal, compara cubo y octaedro o mira la red. En el cubo, activa UV y prueba a quitar el europio.',
      en: 'Rotate the crystal, compare cube and octahedron, or inspect the lattice. Under UV, remove europium from the cube.',
    },
  },
  size: { w: 96, h: 114 },
  scale: 'real',
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [96, 0], offset: -5.5, label: '96 mm' },
    { kind: 'linear', from: [96, 0], to: [96, 114], offset: -5.5, label: '114 mm' },
  ],
};
