import { bi } from '../../i18n';
import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

const size = cardSize('A7', true);

export const meta: ObjectMeta = {
  kind: 'pcalamp',
  cluster: 'S3',
  name: bi('Lámpara PCA', 'PCA lamp'),
  caption: bi('Gira la nube y mide su proyección.', 'Turn the cloud and measure its projection.'),
  info: {
    what: {
      es: 'Una nube de puntos proyecta una sombra sobre una recta. La primera componente del PCA es la dirección que conserva más varianza.',
      en: 'A cloud of points casts a shadow on a line. The first PCA component is the direction that preserves the most variance.',
    },
    how: {
      es: 'Gira la nube arrastrando o con las flechas y pulsa PCA para alinearla con la dirección de mayor varianza.',
      en: 'Drag or use the arrows to rotate the cloud, then press PCA to align it with the direction of greatest variance.',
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
