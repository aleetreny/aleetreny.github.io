import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

const { w, h } = cardSize('A6', false);

export const meta: ObjectMeta = {
  kind: 'nautilus',
  cluster: 'T3',
  name: { es: 'Lámina de Nautilus', en: 'Nautilus specimen plate' },
  caption: {
    es: 'Abre la concha por la mitad y compara su espiral con la famosa áurea.',
    en: 'Slice the shell open and compare its spiral with the golden one.',
  },
  info: {
    what: {
      es: 'Mucha gente dice que el Nautilus sigue la espiral áurea, pero en realidad se enrolla bastante más cerrado. Aquí puedes abrir su concha por dentro y compararlas cara a cara.',
      en: 'People often say the Nautilus follows the golden spiral, but it actually coils much tighter. Slice the shell open here to compare them side by side.',
    },
    how: {
      es: 'Pulsa la concha o el botón Sección para ver el interior, cambia de especie abajo y pruébala con luz UV.',
      en: 'Click the shell or the Section button to peek inside, switch species below, and try it under UV light.',
    },
  },
  size: { w, h },
  scale: 'card',
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [w, 0], offset: -5.5, label: '105 mm' },
    { kind: 'linear', from: [w, 0], to: [w, h], offset: -5.5, label: '148 mm' },
  ],
};
