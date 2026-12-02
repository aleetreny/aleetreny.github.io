import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'coriolis',
  cluster: 'S2',
  name: { es: 'Efecto Coriolis', en: 'Coriolis turntable' },
  caption: {
    es: 'Lanza una bola desde el centro y fíjate en qué marca del borde toca.',
    en: 'Roll a ball from the centre and see which mark on the rim it hits.',
  },
  info: {
    what: {
      es: 'Sobre este plato sin rozamiento, la bola sigue una recta vista desde fuera. Si giras con el plato, la misma bola dibuja una curva. Invierte el giro y la curva cambia de lado.',
      en: 'On this frictionless turntable, the ball travels straight when seen from the room. Ride the disc and the same ball traces a curve. Reverse the spin and it bends the other way.',
    },
    how: {
      es: 'Pulsa en el borde para apuntar. Cambia entre Disco y Fuera durante el viaje. Norte y Sur invierten el giro.',
      en: 'Click the rim to aim. Switch between Disc and Room mid-flight. North and South reverse the spin.',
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
