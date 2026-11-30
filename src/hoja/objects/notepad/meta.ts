import type { ObjectMeta } from '../types';

/** ISO A7 tear-off notepad (74 × 105 mm) beside a Ø 36 mm receipt spike. */
export const meta: ObjectMeta = {
  kind: 'notepad',
  cluster: 'T1',
  name: { es: 'Bloc A7 y pincho', en: 'A7 Pad & Spike' },
  caption: { es: '74 × 105 mm · escribe y arranca', en: '74 × 105 mm · write & tear' },
  info: {
    what: {
      es: 'Un bloc A7 perforado y un pincho para las hojas que vas arrancando. La hoja nueva queda lista para seguir escribiendo.',
      en: 'A perforated A7 pad and a spike for the sheets you tear off. A fresh sheet is ready for your next note.',
    },
    how: {
      es: 'Dibuja con el puntero o con flechas y Espacio. Arrastra el perforado o pulsa T para arrancar la hoja y dejarla en el pincho.',
      en: 'Draw with the pointer or with the arrows and Space. Drag the perforation or press T to tear the sheet onto the spike.',
    },
  },
  size: { w: 138, h: 105 },
  scale: 'real',
  dims: [
    { kind: 'linear', from: [0, 0], to: [74, 0], offset: -6, label: '74 mm (A7)' },
    { kind: 'linear', from: [0, 105], to: [0, 0], offset: -6, label: '105 mm' },
    { kind: 'diameter', centre: [120, 58], r: 18, angle: -Math.PI / 4, label: 'Ø 36 mm' },
  ],
};
