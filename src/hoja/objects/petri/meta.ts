import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'petri',
  cluster: 'S1',
  name: { es: 'Placa de Petri', en: 'Petri dish' },
  caption: { es: 'Dos líquidos que compiten y dibujan manchas de cebra o coral.', en: 'Two competing liquids that paint zebra stripes and coral.' },
  info: {
    what: {
      es: 'Parece magia, pero solo son dos sustancias mezclándose y reaccionando en un plato. Con ajustar dos numeritos aparecen solos lunares, rayas de cebra o laberintos de coral.',
      en: 'It looks alive, yet it is just two chemicals spreading and reacting in a dish. Tweak two numbers and spots, zebra stripes or coral mazes grow all by themselves.',
    },
    how: {
      es: 'Elige uno de los seis puntos del cuadrito o toca el plato para echar una gota nueva de reactivo.',
      en: 'Pick one of the six dots on the little chart, or click the dish to drop in a fresh splash of reagent.',
    },
  },
  size: { w: 90, h: 90 },
  scale: 'real',
  dims: [{ kind: 'diameter', centre: [45, 45], r: 45, angle: -Math.PI / 2, label: 'Ø 90 mm' }],
  heavy: true,
};
