import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'barometer',
  cluster: 'T2',
  name: { es: 'Barómetro de Málaga', en: 'Málaga barometer' },
  caption: {
    es: 'Pesa el aire que hay sobre Málaga (10 toneladas por metro cuadrado) y cambia de levante a terral.',
    en: 'Weigh the air over Málaga (10 tonnes per square metre) and shift from Levante to Terral.',
  },
  info: {
    what: {
      es: 'La presión atmosférica es el peso del aire sobre tu cabeza: unas 10 toneladas por metro cuadrado. En Málaga, unos pocos hectopascales deciden entre levante fresco o terral.',
      en: 'Air pressure is the weight of the sky above you: ~10 tonnes per square metre. In Málaga, a small swing separates a cool Levante breeze from the scorching Terral wind.',
    },
    how: {
      es: 'Arrastra la aguja o elige un viento de Málaga, fija la aguja testigo y dale un golpecito al cristal.',
      en: 'Drag around the dial or pick a Málaga wind regime, set the reference hand, and tap the glass.',
    },
  },
  size: { w: 104, h: 118 },
  scale: 'real',
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [104, 0], offset: -9.5, label: '104 mm' },
    { kind: 'linear', from: [104, 0], to: [104, 118], offset: -5.5, label: '118 mm' },
    { kind: 'linear', from: [10.5, 0], to: [93.5, 0], offset: -4.2, label: 'Ø 83 mm' },
  ],
};
