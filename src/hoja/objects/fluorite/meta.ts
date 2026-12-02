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
      es: 'La fluorita dio nombre a la fluorescencia. Crece en cubos, pero sus planos atómicos permiten partirla en un octaedro perfecto, y las impurezas atrapadas en su red brillan bajo luz UV.',
      en: 'Fluorite literally gave fluorescence its name. Though it grows as cubes, its atomic planes cleave cleanly into a perfect octahedron, and impurities in its CaF₂ lattice glow under UV.',
    },
    how: {
      es: 'Arrastra el cristal para girarlo en 3D, pulsa Exfoliar {111} para partirlo, activa Red CaF₂ y prueba la luz UV.',
      en: 'Drag the crystal to rotate it in 3D, press Cleave {111} to split its corners, toggle the CaF₂ lattice, and try UV.',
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
