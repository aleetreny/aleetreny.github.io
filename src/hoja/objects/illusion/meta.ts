import { bi } from '../../i18n';
import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

const size = cardSize('A7', true);

export const meta: ObjectMeta = {
  kind: 'illusion',
  cluster: 'T3',
  name: bi('Banco perceptivo', 'Perceptual bench'),
  caption: bi('Dos trucos visuales en los que tus ojos te juran algo que no es.', 'Two visual tricks where your eyes swear something false is true.'),
  info: {
    what: {
      es: 'Me encanta recordar que ver no es fotografiar: aquí unas rayas totalmente rectas parecen torcidas, y dos cuadrados del mismo color exacto parecen distinto tono según su fondo.',
      en: 'I love this reminder that seeing is not a camera: perfectly straight lines look tilted here, and two squares of the exact same blue look different depending on their background.',
    },
    how: {
      es: 'Cambia entre Café Wall y Contraste, mueve los ladrillos con el deslizador y pulsa Verificar o Puente.',
      en: 'Switch between Café Wall and Contrast, slide the bricks, and press Verify or Bridge to break the spell.',
    },
  },
  size,
  scale: 'card',
  dims: [
    { kind: 'linear', from: [0, 0], to: [size.w, 0], offset: -4, label: `${size.w} mm` },
    { kind: 'linear', from: [0, size.h], to: [0, 0], offset: -4, label: `${size.h} mm` },
  ],
};
