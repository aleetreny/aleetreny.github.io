import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'epicycles',
  cluster: 'S2',
  name: { es: 'Epiciclos de Fourier', en: 'Fourier epicycles' },
  caption: {
    es: 'Dibuja un bucle o cambia de figura y ajusta los armónicos K.',
    en: 'Draw a closed loop or switch shapes and vary harmonics K.',
  },
  info: {
    what: {
      es: 'Un disco armónico de Fourier: descompone cualquier contorno cerrado en círculos que giran a frecuencias enteras. Con pocos armónicos ya recupera casi toda la energía de la forma.',
      en: 'A Fourier harmonic plate: it decomposes any closed contour into rotating circles at integer frequencies. Even a few harmonics capture nearly all of the curve’s energy.',
    },
    how: {
      es: 'Dibuja un bucle cerrado dentro del círculo o cambia de figura, ajusta el número de armónicos K y pulsa Pausa.',
      en: 'Draw a closed loop inside the circle or switch shapes, slide the harmonic count K and toggle Play/Pause.',
    },
  },
  size: { w: 120, h: 120 },
  scale: 'real',
  heavy: true,
  dims: [
    { kind: 'diameter', centre: [60, 60], r: 60, angle: -Math.PI / 2, label: 'Ø 120 mm' },
  ],
};
