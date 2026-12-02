import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

const { w, h } = cardSize('A6', true);

export const meta: ObjectMeta = {
  kind: 'kleiber',
  cluster: 'S1',
  name: { es: 'Ley de Kleiber (M³/⁴)', en: 'Kleiber’s 3/4 scaling law' },
  caption: {
    es: 'De la musaraña a la ballena: casi todo mamífero vive mil millones de latidos.',
    en: 'From shrew to blue whale: nearly every mammal gets one billion heartbeats.',
  },
  info: {
    what: {
      es: 'El metabolismo escala como M³/⁴, el pulso baja como M⁻¹/⁴ y la vida sube como M¹/⁴: casi todo mamífero tiene ~1 000 millones de latidos. Nosotros hacemos trampa: casi el triple.',
      en: 'Metabolism scales as M³/⁴, pulse drops as M⁻¹/⁴ and lifespan rises as M¹/⁴, so almost every mammal gets ~1 billion heartbeats. We cheat: nearly three times that.',
    },
    how: {
      es: 'Pulsa cualquier animal o desliza la masa para sentir su pulso real, compara M³/⁴ con M²/³ y mira la red vascular en UV.',
      en: 'Click any mammal or slide body mass to watch its real pulse, toggle M³/⁴ vs M²/³, and reveal the fractal network in UV.',
    },
  },
  size: { w, h },
  scale: 'card',
  heavy: true,
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [w, 0], offset: -5.5, label: '148 mm' },
    { kind: 'linear', from: [w, 0], to: [w, h], offset: -5.5, label: '105 mm' },
  ],
};
