import { cardSize } from '../kit/Card';
import type { ObjectMeta } from '../types';

const { w, h } = cardSize('A6', false);

export const meta: ObjectMeta = {
  kind: 'dna',
  cluster: 'S1',
  name: { es: 'ADN y código genético', en: 'DNA & genetic code' },
  caption: {
    es: 'Abre la doble hélice, transcribe ARN y muta letras para ver qué pasa.',
    en: 'Unzip the double helix, transcribe RNA, and mutate single letters.',
  },
  info: {
    what: {
      es: 'El ADN codifica proteínas en tripletes de 4 letras (A, T, C, G). Como hay 64 tripletes para 20 aminoácidos, mutar una letra puede no cambiar nada… o alterar toda la proteína.',
      en: 'DNA encodes proteins in 3-letter triplets of A, T, C, G. With 64 codons for 20 amino acids, flipping one single letter can be completely silent—or rewrite the whole protein.',
    },
    how: {
      es: 'Arrastra para girar la hélice, abre la cremallera de ARN y pulsa cualquier letra para probar mutaciones silenciosas o letales.',
      en: 'Drag to spin the helix, slide the RNA polymerase zipper open, and click any codon to test silent or missense mutations.',
    },
  },
  size: { w, h },
  scale: 'card',
  heavy: true,
  uv: true,
  dims: [
    { kind: 'linear', from: [0, 0], to: [w, 0], offset: -5.5, label: '105 mm' },
    { kind: 'linear', from: [w, 0], to: [w, h], offset: -5.5, label: '148 mm' },
  ],
};
