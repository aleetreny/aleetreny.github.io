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
      es: 'La ley de Benford predice que, en ciertos datos, el primer dígito es 1 el 30,1 % de las veces y 9 el 4,6 %. Una desviación puede motivar una revisión.',
      en: 'In data that follow Benford’s law, the leading digit is 1 about 30.1% of the time and 9 about 4.6%. A deviation can flag a sample for further review.',
    },
    how: {
      es: 'Cambia de conjunto de datos o pulsa cualquier barra para alterar ese dígito y ver cómo cambia el estadístico χ².',
      en: 'Switch datasets or click any digit bar to tamper with its count and see how the χ² statistic changes.',
    },
  },
  size,
  scale: 'card',
  dims: [
    { kind: 'linear', from: [0, 0], to: [size.w, 0], offset: -4, label: `${size.w} mm` },
    { kind: 'linear', from: [0, size.h], to: [0, 0], offset: -4, label: `${size.h} mm` },
  ],
};
