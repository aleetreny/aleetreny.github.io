import type { ObjectMeta } from '../types';
import { WING_H, WING_W } from './model';

export const meta: ObjectMeta = {
  kind: 'birdwing',
  cluster: 'T3',
  name: { es: 'Ala de vencejo', en: 'Swift wing' },
  caption: {
    es: 'Inclina el perfil hasta que el aire se despegue del ala.',
    en: 'Tilt the section until the air separates from the wing.',
  },
  info: {
    what: {
      es: 'Vista de canto, el ala del vencejo tiene un perfil curvo. Si la inclinas demasiado, el flujo se separa y cae la sustentación. En este modelo, el álula retrasa la pérdida.',
      en: 'Seen edge-on, a swift wing has a curved section. Tilt it too far and the flow separates, reducing lift. In this model the alula delays stall.',
    },
    how: {
      es: 'Sube a 18° y fíjate en la estela. Abre el álula y compara la flecha de sustentación. Los coeficientes son ilustrativos.',
      en: 'Raise the angle to 18° and watch the wake. Open the alula and compare the lift arrow. The coefficients are illustrative.',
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
