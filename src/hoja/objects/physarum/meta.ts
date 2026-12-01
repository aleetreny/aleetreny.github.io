import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'physarum',
  cluster: 'S1',
  name: { es: 'Cultivo de Physarum', en: 'Physarum culture' },
  caption: { es: 'Un moho sin cerebro que diseña rutas como un ingeniero de metro.', en: 'A brainless slime mould that designs routes like a metro map.' },
  info: {
    what: {
      es: 'El Physarum polycephalum es un moho sin neuronas capaz de conectar comida por el camino más eficiente —hasta recreó el metro de Tokio—. Aquí miles de agentes hacen lo mismo.',
      en: 'Physarum polycephalum is a brainless slime mould that links food with tidy shortcuts — it even mimicked Tokyo’s rail network. Here thousands of agents do the same.',
    },
    how: {
      es: 'Pulsa cualquier punto del plato (o apunta con las flechas e Intro) para dejar comida y ver crecer la red.',
      en: 'Click anywhere in the dish (or aim with arrows and Enter) to drop food and watch the network connect it.',
    },
  },
  size: { w: 60, h: 60 },
  scale: 'real',
  dims: [{ kind: 'diameter', centre: [30, 30], r: 30, angle: -Math.PI / 2, label: 'Ø 60 mm' }],
  heavy: true,
};
