import { bi } from '../../i18n';
import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

const size = cardSize('A7', true);

export const meta: ObjectMeta = {
  kind: 'simpson',
  cluster: 'S3',
  name: bi('Paradoja de Simpson', 'Simpson’s paradox'),
  caption: bi('Algo sube en cada grupo por separado… pero baja al juntarlos.', 'A trend goes up inside every group — yet down when you mix them.'),
  info: {
    what: {
      es: 'Es uno de los espejismos más traicioneros de los datos: cada grupo mejora por su lado, pero al mezclarlos en un solo gráfico parece que todo empeora. Separarlos deshace el lío.',
      en: 'One of data’s sneakiest traps: every single group trends upward on its own, yet mix them into one chart and the whole thing slopes down. Splitting them breaks the illusion.',
    },
    how: {
      es: 'Pulsa Ocultar o Ver grupos y mueve el deslizador δ hasta ver cómo se da la vuelta la línea azul.',
      en: 'Toggle Show or Hide groups and slide δ back and forth to watch the blue overall line flip direction.',
    },
  },
  size,
  scale: 'card',
  dims: [
    { kind: 'linear', from: [0, 0], to: [size.w, 0], offset: -4, label: `${size.w} mm` },
    { kind: 'linear', from: [0, size.h], to: [0, 0], offset: -4, label: `${size.h} mm` },
  ],
};
