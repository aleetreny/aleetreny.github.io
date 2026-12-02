import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'orrery',
  cluster: 'S2',
  name: { es: 'Planetario mecánico', en: 'Mechanical orrery' },
  caption: {
    es: 'Da cuerda a los cuatro planetas rocosos y descubre los bucles de Marte y la flor de Venus.',
    en: 'Crank the four rocky planets to reveal Mars’s retrograde loop and Venus’s five-petal rose.',
  },
  info: {
    what: {
      es: 'Mercurio, Venus, Tierra y Marte siguen órbitas de Kepler. Al adelantar la Tierra a Marte parece que este retrocede; unir Tierra y Venus teje una flor de cinco pétalos.',
      en: 'Mercury, Venus, Earth, and Mars follow true Kepler orbits. As Earth overtakes Mars it appears to loop backward in the sky; chords linking Earth and Venus weave a five-petal rose.',
    },
    how: {
      es: 'Arrastra el dial o la manivela para girar el tiempo a mano y alterna entre Órbitas, Bucle de Marte y Flor de Venus.',
      en: 'Drag the dial or crank to wind time by hand, and switch between Orbits, Mars’s loop, and the Venus rose.',
    },
  },
  size: { w: 126, h: 114 },
  scale: 'real',
  heavy: true,
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [126, 0], offset: -5.5, label: '126 mm' },
    { kind: 'linear', from: [126, 0], to: [126, 114], offset: -5.5, label: '114 mm' },
  ],
};
