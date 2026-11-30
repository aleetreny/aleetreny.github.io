import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

const { w, h } = cardSize('A6', false);

export const meta: ObjectMeta = {
  kind: 'saturn',
  cluster: 'S2',
  name: { es: 'Anillos de Saturno', en: 'Saturn’s rings' },
  caption: {
    es: 'Rotación kepleriana y límite de Roche · arrastra la luna al interior.',
    en: 'Keplerian rotation & Roche limit · pull the moonlet inside.',
  },
  info: {
    what: {
      es: 'Anillos de Saturno en rotación kepleriana ω ∝ r⁻³/². Mimas esculpe la división de Cassini por resonancia 2:1 y toda luna helada que cruza el límite de Roche se desgarra en un anillo.',
      en: 'Saturn’s rings in Keplerian rotation ω ∝ r⁻³/². Mimas carves the Cassini Division via a 2:1 resonance, and any icy moonlet crossing the Roche limit is sheared apart into a ring.',
    },
    how: {
      es: 'Acerca la luna con el deslizador r/Rₛ para cruzar el límite de Roche, cambia la inclinación y prueba la luz UV.',
      en: 'Slide the moonlet radius r/Rₛ across the Roche limit, tilt the viewing plane and try UV light.',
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
