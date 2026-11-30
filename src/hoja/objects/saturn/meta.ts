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
      es: 'Anillos de Saturno en rotación kepleriana ω ∝ r⁻³/². La resonancia 2:1 con Mimas está cerca del borde interior de la división de Cassini. El modelo ilustra la disgregación de una luna helada sin cohesión dentro del límite de Roche.',
      en: 'Saturn’s rings in Keplerian rotation ω ∝ r⁻³/². Mimas’s 2:1 resonance lies near the inner edge of the Cassini Division. The model illustrates disruption of a strengthless icy moonlet inside its fluid Roche limit.',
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
