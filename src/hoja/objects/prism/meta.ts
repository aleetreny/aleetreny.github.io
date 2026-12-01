import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'prism',
  cluster: 'S2',
  name: { es: 'Prisma óptico', en: 'Optical prism' },
  caption: {
    es: 'Gira el cristal y separa un haz blanco por longitud de onda — con rayo UV oculto.',
    en: 'Rotate the glass to split white light by wavelength — with a hidden UV ray.',
  },
  info: {
    what: {
      es: 'El vidrio frena un poco más las ondas cortas que las largas, así que cada longitud de onda dobla un ángulo distinto. Si giras demasiado el prisma, la luz queda atrapada dentro.',
      en: 'Glass slows shorter wavelengths slightly more than longer ones, bending each one by a different angle. Turn the prism far enough and the light bounces cleanly inside.',
    },
    how: {
      es: 'Arrastra el plato para girar el prisma, cambia de vidrio abajo, busca la desviación mínima y activa la luz UV.',
      en: 'Drag the dial to rotate the prism, switch glass types below, snap to minimum deviation, and try UV mode.',
    },
  },
  size: { w: 128, h: 98 },
  scale: 'real',
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [128, 0], offset: -5.5, label: '128 mm' },
    { kind: 'linear', from: [128, 0], to: [128, 98], offset: -5.5, label: '98 mm' },
  ],
};
