import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

const { w, h } = cardSize('A6', false);

export const meta: ObjectMeta = {
  kind: 'nautilus',
  cluster: 'T3',
  name: { es: 'Lámina de Nautilus', en: 'Nautilus specimen plate' },
  caption: {
    es: 'Espiral logarítmica en A6 · pulsa para abrir la sección sagital',
    en: 'Logarithmic spiral on A6 · click to open sagittal cross-section',
  },
  info: {
    what: {
      es: 'Espiral logarítmica r(θ) = a·e^(bθ) de ángulo constante. La lámina compara una razón de vuelta ilustrativa de Nautilus W = 3,1 con la áurea W ≈ 6,85.',
      en: 'The shell model uses a constant-angle logarithmic spiral r(θ) = a·e^(bθ). Compare an illustrative Nautilus whorl ratio W = 3.1 with the golden spiral’s W ≈ 6.85.',
    },
    how: {
      es: 'Pulsa la concha para abrir la sección sagital, cambia entre Nautilus, Ammonite y Áurea y prueba la luz UV.',
      en: 'Click the shell to open its sagittal section, compare Nautilus, Ammonite and Golden ratios and try UV light.',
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
