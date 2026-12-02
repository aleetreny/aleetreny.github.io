import type { ObjectMeta } from '../types';

export const D = 116;

export const meta: ObjectMeta = {
  kind: 'birthday',
  cluster: 'S3',
  name: { es: 'Rueda de cumpleaños', en: 'Birthday paradox wheel' },
  caption: {
    es: 'Solo hacen falta 23 personas en una sala para superar el 50 % de que dos cumplan el mismo día.',
    en: 'Only 23 people in a room are needed to beat 50% odds that two share a birthday.',
  },
  info: {
    what: {
      es: 'Tu intuición dice que harían falta unas 180 personas para que dos cumplan años el mismo día, pero bastan 23. ¿El truco? 23 personas forman 253 parejas distintas que pueden coincidir.',
      en: 'Intuition says you need around 180 people for two to share a birthday, yet 23 is enough. The secret: 23 people create 253 distinct pairs, each one a separate chance to collide.',
    },
    how: {
      es: 'Ajusta el número de personas N, sortea una nueva sala o lanza ×100 salas para comprobar la curva. Prueba también la luz UV.',
      en: 'Adjust room size N, draw a fresh room, or simulate ×100 rooms to watch the curve converge. Try UV light too.',
    },
  },
  size: { w: D, h: D },
  scale: 'real',
  uv: true,
  dims: [
    { kind: 'diameter', centre: [D / 2, D / 2], r: D / 2, angle: -Math.PI / 2, label: `Ø ${D} mm` },
  ],
};
