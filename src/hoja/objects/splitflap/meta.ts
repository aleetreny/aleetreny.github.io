import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'splitflap',
  cluster: 'T3',
  name: { es: 'Panel de saludos', en: 'Greetings board' },
  caption: {
    es: 'Paletas como las de los aeropuertos. Cada vez que llegas, te saluda en un idioma distinto.',
    en: 'Flaps like an old airport board. Every time you arrive, it says hello in another language.',
  },
  info: {
    what: {
      es: 'Como los paneles de llegadas de los aeropuertos: unas paletas que giran letra a letra. Aquí solo anuncian una cosa: hola, en uno de casi cincuenta idiomas, al azar.',
      en: 'Like the arrivals boards at airports: little flaps that turn letter by letter. This one only announces one thing: hello, in one of nearly fifty languages, at random.',
    },
    how: {
      es: 'Se pone en marcha solo al llegar. Pulsa el panel o la tecla para que gire a otro idioma.',
      en: 'It starts by itself when you arrive. Press the board or the key to spin to another language.',
    },
  },
  size: { w: 86, h: 86 },
  scale: 'real',
  direct: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [86, 0], offset: -9, label: '86 mm' },
    { kind: 'linear', from: [6, 0], to: [80, 0], offset: -4, label: '74 mm' },
    { kind: 'linear', from: [86, 0], to: [86, 86], offset: -5.5, label: '86 mm' },
  ],
};
