import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'voronoi',
  cluster: 'S2',
  name: { es: 'Teselación de Voronoi', en: 'Voronoi tessellation' },
  caption: {
    es: 'Coloca semillas, arrástralas y aplica un paso de Lloyd.',
    en: 'Place and drag seeds, then apply a Lloyd step.',
  },
  info: {
    what: {
      es: 'Un diagrama de Voronoi asigna cada punto del plano a la semilla más cercana. La triangulación de Delaunay conecta las semillas vecinas.',
      en: 'A Voronoi diagram assigns each point in the plane to its nearest site. A Delaunay triangulation connects neighbouring sites.',
    },
    how: {
      es: 'Pulsa para añadir semillas o arrástralas. Pulsa Dual para ver las conexiones y Lloyd +1 para centrarlas en sus celdas.',
      en: 'Click to add sites or drag them. Press Dual to show the connections and Lloyd +1 to move the sites to their cell centres.',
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
