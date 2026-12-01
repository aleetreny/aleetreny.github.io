import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

const { w, h } = cardSize('A6', false);

export const meta: ObjectMeta = {
  kind: 'saturn',
  cluster: 'S2',
  name: { es: 'Anillos de Saturno', en: 'Saturn’s rings' },
  caption: {
    es: 'Acerca una luna a Saturno hasta que su gravedad la haga añicos.',
    en: 'Pull a moonlet toward Saturn until gravity tears it into a ring.',
  },
  info: {
    what: {
      es: 'Si una luna de hielo se acerca demasiado a Saturno (el límite de Roche), la gravedad tira más fuerte del lado cercano que del lejano y la deshace en mil trozos, como un anillo.',
      en: 'If an icy moon drifts too close to Saturn (past the Roche limit), gravity pulls harder on its near side than its far side, ripping it into a sparkling ring of fragments.',
    },
    how: {
      es: 'Mueve el deslizador r hacia la izquierda para cruzar la línea azul, inclina la vista y prueba la luz UV.',
      en: 'Drag the r slider left across the dashed blue limit, tilt the viewing angle, and try it under UV light.',
    },
  },
  size: { w, h },
  scale: 'card',
  heavy: true,
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [w, 0], offset: -5.5, label: '105 mm' },
    { kind: 'linear', from: [w, 0], to: [w, h], offset: -5.5, label: '148 mm' },
  ],
};
