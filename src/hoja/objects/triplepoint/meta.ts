import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'triplepoint',
  cluster: 'S1',
  name: { es: 'Punto triple del agua', en: 'Water phase diagram' },
  caption: {
    es: 'Mueve presión y temperatura hasta que el agua hierva y se congele a la vez.',
    en: 'Slide pressure and temperature until water boils and freezes at once.',
  },
  info: {
    what: {
      es: 'A 0,01 °C y 612 Pa el agua hierve y se congela a la vez: es su punto triple. Y si subes más allá de 374 °C y 22 MPa, líquido y gas dejan de existir por separado.',
      en: 'At 0.01 °C and 612 Pa, water boils and freezes at the exact same instant—its triple point. Push past 374 °C and 22 MPa, and liquid and gas merge into a supercritical fluid.',
    },
    how: {
      es: 'Arrastra el punto por el diagrama P–T o prueba los cuatro botones y observa las moléculas en la mirilla.',
      en: 'Drag the marker across the P–T diagram or tap the four presets and watch the H₂O molecules inside the porthole.',
    },
  },
  size: { w: 124, h: 96 },
  scale: 'real',
  heavy: true,
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [124, 0], offset: -5.5, label: '124 mm' },
    { kind: 'linear', from: [124, 0], to: [124, 96], offset: -5.5, label: '96 mm' },
  ],
};
