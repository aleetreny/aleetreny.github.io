import { bi } from '../../i18n';
import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

const size = cardSize('A7', true);

export const meta: ObjectMeta = {
  kind: 'benford',
  cluster: 'S3',
  name: bi('Ley de Benford', 'Benford’s law'),
  caption: bi('En cifras reales casi siempre gana el 1; si alguien inventa números, canta.', 'In real-life numbers, 1 leads far more often than 9; made-up ones stand out.'),
  info: {
    what: {
      es: 'Parece mentira, pero en facturas, ríos o poblaciones el 1 sale primero el 30,1 % de las veces y el 9 solo el 4,6 %. Si alguien falsea datos a ojo, la trampa salta a la vista.',
      en: 'It sounds crazy, but in real bills, rivers or populations, 1 leads 30.1% of the time and 9 just 4.6%. Make numbers up by hand and the mismatch gives it away.',
    },
    how: {
      es: 'Cambia de tabla abajo o pulsa cualquier barra para inflar ese número y ver cuándo salta la alarma.',
      en: 'Switch datasets below or click any bar to pad that digit and watch the anomaly alarm go off.',
    },
  },
  size,
  scale: 'card',
  dims: [
    { kind: 'linear', from: [0, 0], to: [size.w, 0], offset: -4, label: `${size.w} mm` },
    { kind: 'linear', from: [0, size.h], to: [0, 0], offset: -4, label: `${size.h} mm` },
  ],
};
