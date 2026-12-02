import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'foucault',
  cluster: 'S2',
  name: { es: 'Péndulo de Foucault', en: 'Foucault pendulum' },
  caption: {
    es: 'El péndulo va siempre recto: es Málaga la que gira debajo tirando los pivotes.',
    en: 'The bob swings straight: it is Málaga turning underneath that knocks the pegs down.',
  },
  info: {
    what: {
      es: 'En 1851 Foucault probó que la Tierra gira sin mirar al cielo. En Málaga (36,7° N) el suelo rota casi 9° por hora bajo el péndulo; en el Ecuador no gira y en el sur va al revés.',
      en: 'In 1851 Foucault proved Earth spins without checking the sky. In Málaga (36.7° N) the floor turns almost 9° an hour beneath the bob; at the Equator it stops, and south reverses.',
    },
    how: {
      es: 'Pulsa dentro del foso para lanzar el péndulo en otra dirección, cambia de latitud abajo o repón los 24 pivotes.',
      en: 'Click inside the pit to launch along a new heading, switch latitudes below, or stand all 24 pegs back up.',
    },
  },
  size: { w: 112, h: 118 },
  scale: 'real',
  heavy: true,
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [112, 0], offset: -5.5, label: '112 mm' },
    { kind: 'linear', from: [112, 0], to: [112, 118], offset: -5.5, label: '118 mm' },
  ],
};
