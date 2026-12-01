import type { ObjectMeta } from '../types';

export const W = 82;
export const H = 136;

export const meta: ObjectMeta = {
  kind: 'padelspin',
  cluster: 'T2',
  name: { es: 'Pala y efecto', en: 'Padel spin racket' },
  caption: {
    es: 'Prueba golpes de pádel y mira cómo el efecto Magnus y el cristal cambian el bote.',
    en: 'Launch padel shots and watch Magnus lift and glass-wall spin change the bounce.',
  },
  info: {
    what: {
      es: 'Juego al pádel desde los 7 años y los rebotes con efecto son pura magia. El efecto Magnus curva la bola en el aire y la fricción en el cristal saca un remate por 3 o mata una víbora abajo.',
      en: 'I have played padel since age 7, and spin bounces are pure magic. Magnus lift curves the ball mid-air, while glass friction kicks a topspin smash over the 3 m wall or kills a slice low.',
    },
    how: {
      es: 'Elige un golpe (Víbora, Por 3, Bandeja o Globo), mueve el deslizador de efecto y pulsa el puño para lanzar otra bola.',
      en: 'Pick a shot (Víbora, Por 3, Bandeja or Lob), slide the spin control, and press the grip to launch another ball.',
    },
  },
  size: { w: W, h: H },
  scale: 'real',
  heavy: true,
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [W, 0], offset: -5.5, label: `${W} mm` },
    { kind: 'linear', from: [W, 0], to: [W, H], offset: -5.5, label: `${H} mm` },
  ],
};
