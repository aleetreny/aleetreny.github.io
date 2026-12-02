import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'snowflake',
  cluster: 'S1',
  name: { es: 'Cristal de nieve', en: 'Snow crystal' },
  caption: {
    es: 'Cambia el aire de la cámara y mira qué forma toma el hielo.',
    en: 'Change the air in the chamber and see what shape the ice takes.',
  },
  info: {
    what: {
      es: 'A unos −5 °C, el hielo suele crecer en columnas o agujas. Cerca de −15 °C, más vapor puede convertir una placa lisa en una dendrita. El diagrama de Nakaya recoge esos cambios.',
      en: 'Near −5 °C, ice often grows as columns or needles. Near −15 °C, extra vapour can turn a plain plate into a dendrite. The Nakaya diagram maps those changes.',
    },
    how: {
      es: 'Cambia la temperatura y el exceso de vapor o prueba las cuatro formas. Pulsa Sembrar y luego Crecer para repetir.',
      en: 'Adjust temperature and excess vapour or try the four habits. Press Seed and then Grow to start again.',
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
