import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'ferrofluid',
  cluster: 'S1',
  name: { es: 'Ferrofluido', en: 'Ferrofluid' },
  caption: { es: 'Acerca el imán. Modelo del umbral de Rosensweig.', en: 'Bring the magnet close. Rosensweig onset model.' },
  info: {
    what: {
      es: 'Un ferrofluido forma picos cuando el campo magnético supera cierto umbral. El modelo reproduce esa inestabilidad de Rosensweig.',
      en: 'A ferrofluid forms spikes once the magnetic field crosses a threshold. This model reproduces the Rosensweig instability.',
    },
    how: {
      es: 'Mueve el puntero o usa las flechas para acercar el imán, y pulsa para fijarlo o retirarlo.',
      en: 'Move the pointer or use the arrows to bring the magnet closer, and click to pin or remove it.',
    },
  },
  size: { w: 70, h: 70 },
  scale: 'real',
  dims: [{ kind: 'diameter', centre: [35, 35], r: 35, angle: -Math.PI / 2, label: 'Ø 70 mm' }],
  heavy: true,
};
