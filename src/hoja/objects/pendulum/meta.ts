import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'pendulum',
  cluster: 'S2',
  name: { es: 'Péndulo doble', en: 'Double pendulum' },
  caption: {
    es: 'Suelta las dos pesas y sigue la huella y el reparto de energía.',
    en: 'Release the two weights and follow the trace and the energy split.',
  },
  info: {
    what: {
      es: 'Las dos pesas van cambiando altura por velocidad. La barra separa energía potencial y cinética. En este modelo sin rozamiento, la suma se mantiene casi fija.',
      en: 'The two weights trade height for speed. The bar splits potential and kinetic energy. In this frictionless model, the sum stays nearly constant.',
    },
    how: {
      es: 'Suelta o arrastra una pesa y sigue su huella. Relanzar cambia la postura de partida.',
      en: 'Release or drag a weight and follow its trace. Drop again changes the starting pose.',
    },
  },
  size: { w: 96, h: 120 },
  scale: 'real',
  heavy: true,
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [96, 0], offset: -5.5, label: '96 mm' },
    { kind: 'linear', from: [96, 0], to: [96, 120], offset: -5.5, label: '120 mm' },
  ],
};
