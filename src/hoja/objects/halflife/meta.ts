import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'halflife',
  cluster: 'S2',
  name: { es: 'Semivida y carbono-14', en: 'Radioactive half-life' },
  caption: {
    es: 'Cien átomos lanzan una moneda cuántica y forman un reloj que fecha fósiles.',
    en: 'A hundred atoms flip quantum coins and build a clock that dates fossils.',
  },
  info: {
    what: {
      es: 'Nadie puede predecir cuándo decae un átomo concreto, pero de cien desaparece más o menos la mitad en cada semivida. Así el carbono-14 fecha fósiles y pinturas rupestres.',
      en: 'Nobody can predict when a single unstable atom will decay, yet about half of a hundred vanish every half-life. That statistical clock lets carbon-14 date fossils and cave art.',
    },
    how: {
      es: 'Pulsa Correr o da saltos de +1 t½ para ver la curva frente al azar, cambia de isótopo y prueba la luz UV.',
      en: 'Press Run or step +1 t½ to compare random decay against the smooth curve, switch isotopes, and try UV.',
    },
  },
  size: { w: 120, h: 98 },
  scale: 'real',
  heavy: true,
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [120, 0], offset: -5.5, label: '120 mm' },
    { kind: 'linear', from: [120, 0], to: [120, 98], offset: -5.5, label: '98 mm' },
  ],
};
