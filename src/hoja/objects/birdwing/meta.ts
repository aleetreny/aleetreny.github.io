import type { ObjectMeta } from '../types';
import { WING_H, WING_W } from './model';

export const meta: ObjectMeta = {
  kind: 'birdwing',
  cluster: 'T3',
  name: { es: 'Ala de vencejo', en: 'Swift wing' },
  caption: {
    es: 'Ala de vencejo a tamaño real: inclínala hasta entrar en pérdida y abre el álula.',
    en: 'A true-size swift wing: pitch it into a stall, then pop open the alula.',
  },
  info: {
    what: {
      es: 'Un vencejo común de Málaga en tamaño real. Si inclinas demasiado el ala, el aire se despega y entra en pérdida; pero al abrir el álula —su pluma pulgar—, el flujo vuelve a pegarse.',
      en: 'A Málaga common swift wing at true size. Tilt it too steep and airflow rips off into a stall—until its tiny thumb-feather (the alula) pops open and snaps the wind back on.',
    },
    how: {
      es: 'Arrastra el ala o desliza el ángulo α hasta ver remolinos, abre el Álula para recuperar sustentación y prueba la luz UV.',
      en: 'Drag the wing or slide angle α until eddies break loose, pop open the Alula to restore lift, and try UV for X-ray bones.',
    },
  },
  size: { w: WING_W, h: WING_H },
  scale: 'real',
  heavy: true,
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [WING_W, 0], offset: -5.5, label: '148 mm' },
    { kind: 'linear', from: [WING_W, 0], to: [WING_W, WING_H], offset: -5.5, label: '86 mm' },
  ],
};
