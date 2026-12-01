import { bi } from '../../i18n';
import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

const size = cardSize('A7', false);

export const meta: ObjectMeta = {
  kind: 'buffon',
  cluster: 'S3',
  name: bi('Aguja de Buffon', 'Buffon’s needle'),
  caption: bi('Tira palillos al suelo de tarima y calcula π solo contando cruces.', 'Drop sticks onto wooden floorboards and estimate π just by counting.'),
  info: {
    what: {
      es: 'Me flipa este truco del siglo XVIII: tiras agujas sobre un suelo de tablas paralelas y, contando cuántas pisan una raya, acabas sacando el número π sin usar ningún círculo.',
      en: 'I love this 18th-century trick: drop needles onto parallel floorboards and count how many cross a crack. With enough drops, out pops π — without a single circle in sight.',
    },
    how: {
      es: 'Pulsa +1 o +50 para soltar agujas, cambia su largo con el deslizador y mira cómo la gráfica se acerca a π.',
      en: 'Press +1 or +50 to drop needles, adjust their length with the slider, and watch the curve creep toward π.',
    },
  },
  size,
  scale: 'card',
  heavy: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [size.w, 0], offset: -4.5, label: `${size.w} mm` },
    { kind: 'linear', from: [size.w, 0], to: [size.w, size.h], offset: -4.5, label: `${size.h} mm` },
  ],
};
