import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'coriolis',
  cluster: 'S2',
  name: { es: 'Efecto Coriolis', en: 'Coriolis turntable' },
  caption: {
    es: 'Lanza viento sobre la Tierra girando y cambia a vista espacial para ver el truco.',
    en: 'Launch wind across a spinning Earth, then switch to Space view to see the secret.',
  },
  info: {
    what: {
      es: 'Los huracanes giran al revés en cada hemisferio por el efecto Coriolis. Cambia a vista espacial y descubre el truco: el viento va recto y es la Tierra quien gira debajo.',
      en: 'Hurricanes spin opposite ways in each hemisphere because of the Coriolis effect. Switch to Space view to see the secret: the wind travels dead straight while Earth spins underneath it.',
    },
    how: {
      es: 'Pulsa en el disco para lanzar viento, cambia de hemisferio (N/S), alterna Tierra/Espacio y ajusta la velocidad ω.',
      en: 'Click the globe to launch a wind parcel, flip North/South hemisphere, toggle Earth/Space frame, and slide spin ω.',
    },
  },
  size: { w: 108, h: 122 },
  scale: 'real',
  heavy: true,
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [108, 0], offset: -5.5, label: '108 mm' },
    { kind: 'linear', from: [108, 0], to: [108, 122], offset: -5.5, label: '122 mm' },
  ],
};
