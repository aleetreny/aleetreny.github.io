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
      es: 'El ADN escribe las proteínas con cuatro letras (A, T, C, G) leídas de tres en tres. Hay 64 tripletes para 20 aminoácidos: cambiar una letra puede no hacer nada… o estropear la proteína.',
      en: 'DNA spells proteins with four letters (A, T, C, G) read three at a time. With 64 codons for 20 amino acids, one changed letter can be silent, or rewrite the whole protein.',
    },
    how: {
      es: 'Arrastra para girar la hélice, abre la cremallera de ARN y pulsa una letra: ¿mutación silenciosa o proteína nueva?',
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
