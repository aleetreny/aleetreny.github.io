import { bi } from '../../i18n';
import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

const size = cardSize('A7', true);

export const meta: ObjectMeta = {
  kind: 'benford',
  cluster: 'S3',
  name: bi('Ley de Benford', 'Benford’s law'),
  caption: bi('Primer dígito: 30,1 % unos frente a 4,6 % nueves.', 'Leading digits: 30.1% ones versus 4.6% nines.'),
  info: {
    what: {
      es: 'La ley de Benford predice que el primer dígito de muchos datos reales no es uniforme: el 1 aparece el 30,1 % de las veces y el 9 solo el 4,6 %. Sirve para detectar datos manipulados.',
      en: 'Benford’s law predicts that leading digits in scale-invariant data are not uniform: 1 appears 30.1% of the time and 9 only 4.6%. Auditors use it to spot fabricated numbers.',
    },
    how: {
      es: 'Cambia de conjunto de datos o pulsa cualquier barra para alterar ese dígito y ver subir el estadístico χ².',
      en: 'Switch datasets or click any digit bar to tamper with its count and watch the χ² statistic climb.',
    },
  },
  size,
  scale: 'card',
  dims: [
    { kind: 'linear', from: [0, 0], to: [size.w, 0], offset: -4, label: `${size.w} mm` },
    { kind: 'linear', from: [0, size.h], to: [0, 0], offset: -4, label: `${size.h} mm` },
  ],
};
