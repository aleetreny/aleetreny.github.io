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
      es: 'En Frulogy llevé aguacates de Málaga directo del campo a Europa en 48 h. Cada intermediario abre una cuña que sube el precio, recorta al agricultor y destruye ventas que ambos querían.',
      en: 'With Frulogy I shipped Málaga avocados straight from farms to Europe in 48 h. Middlemen open a price wedge that raises checkout cost, squeezes farmers, and wipes out mutually wanted sales.',
    },
    how: {
      es: 'Arrastra las curvas S y D o aplica un choque. Pulsa el hueso para activar Frulogy 48 h y ver desaparecer la pérdida.',
      en: 'Drag curves S and D or trigger a shock. Press the pit to turn on Frulogy 48 h and watch the deadweight loss collapse.',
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
