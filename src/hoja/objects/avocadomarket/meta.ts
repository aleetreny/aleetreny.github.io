import type { ObjectMeta } from '../types';

export const W = 94;
export const H = 126;

export const meta: ObjectMeta = {
  kind: 'avocadomarket',
  cluster: 'S3',
  name: { es: 'Lonja del aguacate', en: 'Avocado market' },
  caption: {
    es: 'Mueve oferta y demanda y pulsa el hueso para quitar intermediarios con Frulogy.',
    en: 'Drag supply and demand and tap the pit to cut out middlemen with Frulogy.',
  },
  info: {
    what: {
      es: 'En Frulogy llevaba aguacates de Málaga del campo a Europa en 48 h. En este modelo, la cadena separa lo que pagas de lo que cobra el campo. Las cajas huecas representan ventas perdidas.',
      en: 'With Frulogy I shipped Málaga avocados from farm to Europe in 48 h. In this model, the chain adds a cost between what you pay and what the farm gets. Empty crates show lost sales.',
    },
    how: {
      es: 'Mueve las curvas o aplica un choque. Pulsa el hueso para comparar los tickets y las cajas de la venta directa.',
      en: 'Drag the curves or apply a shock. Press the pit to compare receipts and crates under direct sales.',
    },
  },
  size: { w: W, h: H },
  scale: 'real',
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [W, 0], offset: -5.5, label: `${W} mm` },
    { kind: 'linear', from: [W, 0], to: [W, H], offset: -5.5, label: `${H} mm` },
  ],
};
