import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'life',
  cluster: 'S2',
  name: { es: 'Juego de la vida', en: 'Game of Life' },
  caption: {
    es: 'Dibuja unos puntitos y míralos cobrar vida solos en la cuadrícula.',
    en: 'Draw a few dots and watch them come alive on their own.',
  },
  info: {
    what: {
      es: 'El clásico juego de Conway: tú solo pones puntos y tres reglas tontas deciden quién nace o muere según sus vecinos. Sin dirigir nada, aparecen naves que cruzan la pantalla.',
      en: 'Conway’s classic: you just place dots, and three tiny rules decide who is born or dies from their neighbours. Nobody steers them, yet little gliders start cruising across.',
    },
    how: {
      es: 'Dibuja en la cuadrícula o elige una figura abajo, pulsa Iniciar o +1 paso y dale a Vaciar para limpiar.',
      en: 'Draw on the grid or pick a preset shape below, press Run or +1 step, and hit Clear to wipe the board.',
    },
  },
  size: { w: 74, h: 105 },
  scale: 'card',
  heavy: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [74, 0], offset: -5, label: '74 mm' },
    { kind: 'linear', from: [74, 0], to: [74, 105], offset: -5, label: '105 mm' },
  ],
};
