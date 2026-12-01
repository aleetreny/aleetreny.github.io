import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'arcade',
  cluster: 'T3',
  name: { es: 'Consola orbital SONDA-06', en: 'SONDA-06 orbital handheld' },
  caption: {
    es: 'Pilota una nave entre planetas y recoge muestras para seguir volando.',
    en: 'Steer a tiny probe between planets and grab samples for fuel.',
  },
  info: {
    what: {
      es: 'Me encanta jugar con la gravedad: aquí los planetas tiran de tu nave como imanes invisibles. Cada muestra azul que recoges te rellena el depósito para seguir orbitando.',
      en: 'I love playing with gravity: here planets pull your little probe like invisible magnets. Every blue sample you pick up tops up your fuel tank so you can keep orbiting.',
    },
    how: {
      es: 'Pulsa START y dirige los motores con la cruceta, la pantalla o las flechas. Frena con Espacio y pausa con P.',
      en: 'Hit START and steer your thrusters with the pad, screen or arrows. Brake with Space and pause with P.',
    },
  },
  size: { w: 74, h: 120 },
  scale: 'real',
  heavy: true,
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [74, 0], offset: -9, label: '74 mm' },
    { kind: 'linear', from: [6, 0], to: [68, 0], offset: -4, label: '62 mm' },
    { kind: 'linear', from: [74, 0], to: [74, 120], offset: -5.5, label: '120 mm' },
  ],
};
