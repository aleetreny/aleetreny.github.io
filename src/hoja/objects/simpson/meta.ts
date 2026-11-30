import { bi } from '../../i18n';
import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

const size = cardSize('A7', true);

export const meta: ObjectMeta = {
  kind: 'simpson',
  cluster: 'S3',
  name: bi('Paradoja de Simpson', 'Simpson’s paradox'),
  caption: bi('Separa los grupos y comprueba cómo se invierte la tendencia.', 'Split the groups and watch the trend flip sign.'),
  info: {
    what: {
      es: 'En la paradoja de Simpson una tendencia positiva en cada grupo se invierte al mezclarlos. Ocurre cuando una variable oculta desplaza los grupos en sentido contrario.',
      en: 'In Simpson’s paradox a positive trend inside every group reverses when the data are pooled. It happens when a lurking variable shifts the groups in the opposite direction.',
    },
    how: {
      es: 'Pulsa Grupos para revelar los subgrupos y mueve el sesgo δ para ver cómo cambia de signo la recta global.',
      en: 'Press Groups to reveal the subgroups and slide Shift δ to watch the pooled line flip sign.',
    },
  },
  size,
  scale: 'card',
  dims: [
    { kind: 'linear', from: [0, 0], to: [size.w, 0], offset: -4, label: `${size.w} mm` },
    { kind: 'linear', from: [0, size.h], to: [0, 0], offset: -4, label: `${size.h} mm` },
  ],
};
