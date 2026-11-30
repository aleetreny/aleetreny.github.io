import type { ObjectMeta } from '../types';

/** ICAO Doc 9303 TD3 passport booklet: 88 × 125 mm closed. */
export const meta: ObjectMeta = {
  kind: 'passport',
  cluster: 'T1',
  name: { es: 'Pasaporte', en: 'Passport' },
  caption: { es: '60 sellos · tinta UV', en: '60 stamps · UV ink' },
  info: {
    what: {
      es: 'Mi pasaporte de viajes, con sesenta sellos. Cada sello guarda un sitio, un año y una nota o una foto del viaje.',
      en: 'My travel passport, with sixty stamps. Each stamp holds a place, a year and a note or photo from the trip.',
    },
    how: {
      es: 'Abre el pasaporte, pasa páginas con las flechas, pulsa un sello para ver su ficha y enciende la luz UV para ver los detalles.',
      en: 'Open the passport, turn pages with the arrows, click a stamp to see its card and switch on UV light to see the details.',
    },
  },
  size: { w: 88, h: 125 },
  scale: 'real',
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [88, 0], offset: -6, label: '88 mm' },
    { kind: 'linear', from: [88, 0], to: [88, 125], offset: -6, label: '125 mm' },
  ],
};
