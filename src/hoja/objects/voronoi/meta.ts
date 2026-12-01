import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'voronoi',
  cluster: 'S2',
  name: { es: 'Teselación de Voronoi', en: 'Voronoi tessellation' },
  caption: {
    es: 'Reparte el mapa por cercanía, como las manchas de una jirafa.',
    en: 'Split the map by nearest neighbour, like giraffe spots.',
  },
  info: {
    what: {
      es: 'Imagina varios pueblos y que cada casa pertenezca al que le quede más cerca: las fronteras forman este mosaico, igual que las manchas de una jirafa o las alas de una libélula.',
      en: 'Imagine a few towns where every spot belongs to the closest one: the borders make this mosaic, just like giraffe patches or dragonfly wings.',
    },
    how: {
      es: 'Pulsa para añadir puntos o arrástralos. Prueba Dual para unir vecinos y Lloyd +1 para repartirlos mejor.',
      en: 'Click to add points or drag them around. Toggle Dual to link neighbours and press Lloyd +1 to even them out.',
    },
  },
  size: { w: 74, h: 105 },
  scale: 'card',
  heavy: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [74, 0], offset: -5, label: '74 mm' },
    { kind: 'linear', from: [74, 0], to: [74, 105], offset: -5, label: '105 mm' },
  ],
};
