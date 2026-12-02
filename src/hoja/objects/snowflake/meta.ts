import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'snowflake',
  cluster: 'S1',
  name: { es: 'Cristal de nieve', en: 'Snow crystal' },
  caption: {
    es: 'Cambia frío y humedad en pleno vuelo y esculpe un copo irrepetible.',
    en: 'Shift cold and humidity mid-flight to sculpt a one-of-a-kind snowflake.',
  },
  info: {
    what: {
      es: 'Los seis brazos de un copo de nieve crecen separados pero salen idénticos porque cruzan las mismas nubes. Cambia temperatura y humedad a mitad de crecimiento y esculpe uno único.',
      en: 'A snowflake’s six arms grow apart yet match because they fall through the same clouds. Shift temperature and humidity mid-growth to sculpt your own crystal.',
    },
    how: {
      es: 'Cambia la temperatura o humedad mientras crece, elige un régimen de Nakaya o pulsa Sembrar para empezar de cero.',
      en: 'Slide temperature or humidity while it grows, switch Nakaya regimes, or press Seed to nucleate a fresh crystal.',
    },
  },
  size: { w: 108, h: 124 },
  scale: 'real',
  heavy: true,
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [108, 0], offset: -5.5, label: '108 mm' },
    { kind: 'linear', from: [108, 0], to: [108, 124], offset: -5.5, label: '124 mm' },
  ],
};
