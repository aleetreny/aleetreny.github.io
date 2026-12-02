import type { ObjectMeta } from '../types';
import { FORM_H, FORM_W } from './model';

export const meta: ObjectMeta = {
  kind: 'antcolony',
  cluster: 'S1',
  name: { es: 'Hormiguero de feromonas', en: 'Pheromone ant colony' },
  caption: {
    es: 'Sin mapa ni jefa, 136 hormigas hallan el atajo más corto.',
    en: 'No map, no boss: 136 ants discover the shortest route.',
  },
  info: {
    what: {
      es: 'Ninguna hormiga conoce el mapa, pero al dejar rastros de feromonas la colonia entera descubre el camino más corto alrededor de cualquier obstáculo. Nadie manda y aun así sale bien.',
      en: 'No single ant knows the map, yet by laying fading pheromone trails the whole colony finds the shortest path around any obstacle. Nobody is in charge, and it still works.',
    },
    how: {
      es: 'Pulsa o arrastra en el hormiguero para poner azúcar o levantar muros, ajusta la evaporación y usa UV para ver las feromonas.',
      en: 'Click or drag inside the formicarium to drop sugar or build walls, tune evaporation, and switch on UV to light up trails.',
    },
  },
  size: { w: FORM_W, h: FORM_H },
  scale: 'real',
  heavy: true,
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [FORM_W, 0], offset: -5.5, label: '132 mm' },
    { kind: 'linear', from: [FORM_W, 0], to: [FORM_W, FORM_H], offset: -5.5, label: '92 mm' },
  ],
};
