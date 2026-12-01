import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'volcano',
  cluster: 'S1',
  name: { es: 'Corte de volcán', en: 'Volcano cutaway' },
  caption: {
    es: 'Cambia el sílice del magma y decide si fluye lava o explota el cráter.',
    en: 'Tune magma silica and decide between calm lava rivers or a Plinian blast.',
  },
  info: {
    what: {
      es: 'La misma roca fundida puede fluir mansa como un río de lava o explotar en una nube de ceniza. Todo depende del sílice: cuanto más espeso es el magma, más gas atrapa hasta reventar.',
      en: 'The exact same molten rock can ooze calmly like a lava river or blast skyward in an ash cloud. Silica is the key: thicker magma traps gas bubbles until the whole mountain blows.',
    },
    how: {
      es: 'Ajusta el % de sílice (SiO₂), bombea magma con Presurizar hasta la erupción y pruébalo con luz UV.',
      en: 'Slide the silica (SiO₂) percentage, pump magma with Pressurize until it erupts, and try UV thermal mode.',
    },
  },
  size: { w: 128, h: 104 },
  scale: 'real',
  heavy: true,
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [128, 0], offset: -5.5, label: '128 mm' },
    { kind: 'linear', from: [128, 0], to: [128, 104], offset: -5.5, label: '104 mm' },
  ],
};
