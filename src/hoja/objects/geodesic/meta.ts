import type { ObjectMeta } from '../types';

export const W = 116;
export const H = 124;

export const meta: ObjectMeta = {
  kind: 'geodesic',
  cluster: 'T2',
  name: { es: 'Globo ortodrómico', en: 'Great-circle globe' },
  caption: {
    es: 'Gira la Tierra y descubre por qué volar de Málaga a Tokio roza el Ártico.',
    en: 'Spin the Earth and see why flying from Málaga to Tokyo skims the Arctic.',
  },
  info: {
    what: {
      es: 'En un mapa plano la línea recta engaña. Sobre una esfera el camino más corto es un círculo máximo: de Málaga a Tokio, casi a la misma latitud, subir hacia el Ártico ahorra casi 2.000 km.',
      en: 'On a flat map a straight line lies. On a sphere the shortest path is a great circle: from Málaga to Tokyo, nearly the same latitude, arching north toward the Arctic saves almost 2,000 km.',
    },
    how: {
      es: 'Arrastra el globo para girarlo, elige un destino de mi pasaporte abajo y compara el arco real con la línea del mapa plano.',
      en: 'Drag the globe to spin it, pick a destination from my passport below, and compare the true arc against the flat-map line.',
    },
  },
  size: { w: W, h: H },
  scale: 'real',
  heavy: true,
  uv: true,
  dims: [
    { kind: 'diameter', centre: [58, 52], r: 42, angle: -Math.PI / 2, label: 'Ø 84 mm' },
    { kind: 'linear', from: [W, 0], to: [W, H], offset: -5.5, label: `${H} mm` },
  ],
};
