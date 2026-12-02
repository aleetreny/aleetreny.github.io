import type { ObjectMeta } from '../types';

export const meta: ObjectMeta = {
  kind: 'prism',
  cluster: 'S2',
  name: { es: 'Prisma óptico', en: 'Optical prism' },
  caption: {
    es: 'Gira el prisma y abre la luz blanca en sus colores; con luz UV aparece un rayo oculto.',
    en: 'Turn the prism and fan white light into its colours; UV light shows a hidden ray.',
  },
  info: {
    what: {
      es: 'El vidrio frena un poco más las ondas cortas que las largas, así que cada longitud de onda dobla un ángulo distinto. Si giras demasiado el prisma, la luz queda atrapada dentro.',
      en: 'Glass slows shorter wavelengths slightly more than longer ones, bending each one by a different angle. Turn the prism too far and the light stays trapped inside.',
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
