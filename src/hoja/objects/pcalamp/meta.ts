import { bi } from '../../i18n';
import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

const size = cardSize('A7', true);

export const meta: ObjectMeta = {
  kind: 'pcalamp',
  cluster: 'S3',
  name: bi('Lámpara PCA', 'PCA lamp'),
  caption: bi('Gira la nube de puntos hasta que su sombra cuente lo máximo posible.', 'Turn the point cloud until its shadow reveals the most detail.'),
  info: {
    what: {
      es: 'Si alumbras una nube de puntos desde arriba, su sombra en el suelo aplasta parte de la forma. Buscar el ángulo con la sombra más estirada es, en el fondo, todo lo que hace PCA.',
      en: 'Shine a lamp over a 3D cloud of dots and its flat shadow squashes some detail away. Finding the angle with the widest shadow is basically all PCA does.',
    },
    how: {
      es: 'Arrastra la nube (o usa las flechas) para girarla y pulsa PCA para encontrar al instante el mejor ángulo.',
      en: 'Drag the cloud (or use the arrows) to spin it, then press PCA to snap straight to the best angle.',
    },
  },
  size,
  scale: 'card',
  heavy: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [size.w, 0], offset: -4, label: `${size.w} mm` },
    { kind: 'linear', from: [0, size.h], to: [0, 0], offset: -4, label: `${size.h} mm` },
  ],
};
