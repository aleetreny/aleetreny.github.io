import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'chladni',
  cluster: 'S2',
  name: { es: 'Placa de Chladni', en: 'Chladni plate' },
  caption: {
    es: 'Haz vibrar la chapa y la arena dibujará figuras geométricas sola.',
    en: 'Vibrate the metal plate and watch sand arrange itself into patterns.',
  },
  info: {
    what: {
      es: 'Cuando una chapa metálica vibra con un sonido puro, hay zonas que bailan y líneas que se quedan quietas. La arena rebota hasta refugiarse en las zonas tranquilas y dibuja el sonido.',
      en: 'When a metal plate vibrates at one note, parts of it shake while certain lines stay still. Sand bounces away from the shaking until it settles in the quiet spots, drawing the sound.',
    },
    how: {
      es: 'Pasa el ratón por el borde como un arco de violín, o mueve la frecuencia y pulsa Vibrar.',
      en: 'Drag along the rim like a violin bow, or pick a frequency with the slider and press Vibrate.',
    },
  },
  size: { w: 100, h: 100 },
  scale: 'real',
  heavy: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [100, 0], offset: -5, label: '100 mm' },
    { kind: 'linear', from: [100, 0], to: [100, 100], offset: -5, label: '100 mm' },
  ],
};
