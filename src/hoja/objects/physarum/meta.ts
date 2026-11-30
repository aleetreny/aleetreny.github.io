import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'physarum',
  cluster: 'S1',
  name: { es: 'Cultivo de Physarum', en: 'Physarum culture' },
  caption: { es: 'Añade alimento al modelo de agentes inspirado en Jones.', en: 'Add food to the Jones-inspired agent model.' },
  info: {
    what: {
      es: 'Un modelo de las redes de transporte de Physarum polycephalum. Los agentes siguen rastros y conectan los puntos donde encuentran alimento.',
      en: 'A model of the transport networks of Physarum polycephalum. Agents follow trails and connect the places where they find food.',
    },
    how: {
      es: 'Pulsa el cultivo para dejar alimento, o apunta con las flechas y pulsa Intro. Observa por dónde crece la red.',
      en: 'Click the culture to drop food, or aim with the arrows and press Enter. Watch where the network grows.',
    },
  },
  size: { w: 60, h: 60 },
  scale: 'real',
  dims: [{ kind: 'diameter', centre: [30, 30], r: 30, angle: -Math.PI / 2, label: 'Ø 60 mm' }],
  heavy: true,
};
