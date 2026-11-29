import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'dilemma',
  cluster: 'T2',
  name: { es: 'Dos palancas', en: 'Two levers' },
  caption: { es: 'Elige una; el trinquete fija la decisión', en: 'Pick one; the detent locks your decision' },
  size: { w: 92, h: 68 },
  scale: 'real',
  dims: [
    { kind: 'linear', from: [0, 0], to: [92, 0], offset: -5.5, label: '92 mm' },
    { kind: 'linear', from: [92, 0], to: [92, 68], offset: -5.5, label: '68 mm' },
    { kind: 'linear', from: [0, 18.5], to: [0, 40.5], offset: 5.5, label: '22 mm' },
  ],
};
