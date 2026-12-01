import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'splitflap',
  cluster: 'T3',
  name: { es: 'Panel de saludos', en: 'Greetings board' },
  caption: {
    es: 'Paletas como las de los aeropuertos. Saluda en español; tócalo y cambia de idioma.',
    en: 'Flaps like an old airport board. It says hello in Spanish; press it for another language.',
  },
  info: {
    what: {
      es: 'Como los paneles de llegadas de los aeropuertos: unas paletas que giran letra a letra. Aquí solo anuncian una cosa: hola, en uno de casi cincuenta idiomas, al azar.',
      en: 'Like the arrivals boards at airports: little flaps that turn letter by letter. This one only announces one thing: hello, in one of nearly fifty languages, at random.',
    },
    how: {
      es: 'Empieza en español. Pulsa el panel o la tecla y girará hasta otro idioma al azar.',
      en: 'It starts in Spanish. Press the board or the key and it spins to another language at random.',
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
