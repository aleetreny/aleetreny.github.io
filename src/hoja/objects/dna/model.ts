// B-form DNA 3D helical geometry, Watson–Crick base pairing, transcription to
// mRNA, complete 64-codon standard genetic code translation, and live point-
// mutation classification (Wild-type / Silent / Missense / Nonsense STOP).

export type DnaBase = 'A' | 'T' | 'C' | 'G';
export type RnaBase = 'A' | 'U' | 'C' | 'G';
export type MutationClass = 'wildtype' | 'silent' | 'missense' | 'nonsense';

export type GenePreset = {
  id: 'hbb' | 'ins' | 'gfp';
  es: string;
  en: string;
  /** 15-base coding strand (5 codons, 5' -> 3') */
  coding: readonly DnaBase[];
};

/** Real biological coding-strand motifs (5 codons = 15 base pairs):
 *  - HBB (human β-globin codons 2–6): CAC CTG ACT CCT GAG → His Leu Thr Pro Glu
 *    (mutating codon 5 GAG → GTG is the famous HbS sickle-cell Glu→Val substitution;
 *     mutating GAG → GAA is a classic Silent wobble mutation!)
 *  - INS (human preproinsulin start): ATG GCC CTG TGG ATG → Met Ala Leu Trp Met
 *  - GFP (Aequorea victoria green fluorescent protein): ATG AGC AAG GGC GAG → Met Ser Lys Gly Glu */
export const GENE_PRESETS: readonly GenePreset[] = [
  {
    id: 'hbb',
    es: 'Hemoglobina',
    en: 'Hemoglobin',
    coding: ['C', 'A', 'C', 'C', 'T', 'G', 'A', 'C', 'T', 'C', 'C', 'T', 'G', 'A', 'G'],
  },
  {
    id: 'ins',
    es: 'Insulina',
    en: 'Insulin',
    coding: ['A', 'T', 'G', 'G', 'C', 'C', 'C', 'T', 'G', 'T', 'G', 'G', 'A', 'T', 'G'],
  },
  {
    id: 'gfp',
    es: 'Proteína GFP',
    en: 'GFP Protein',
    coding: ['A', 'T', 'G', 'A', 'G', 'C', 'A', 'A', 'G', 'G', 'G', 'C', 'G', 'A', 'G'],
  },
];

export const COMPLEMENT_DNA: Record<DnaBase, DnaBase> = {
  A: 'T',
  T: 'A',
  C: 'G',
  G: 'C',
};

export const HYDROGEN_BONDS: Record<DnaBase, 2 | 3> = {
  A: 2,
  T: 2,
  C: 3,
  G: 3,
};

/** Coding strand DNA base maps directly to mRNA base (T → U). */
export function dnaToMrnaBase(codingBase: DnaBase): RnaBase {
  return codingBase === 'T' ? 'U' : codingBase;
}

/** Complete 64-codon Standard Genetic Code table (3-letter amino acid code or STOP). */
export const CODON_TABLE: Readonly<Record<string, string>> = {
  UUU: 'Phe', UUC: 'Phe', UUA: 'Leu', UUG: 'Leu',
  UCU: 'Ser', UCC: 'Ser', UCA: 'Ser', UCG: 'Ser',
  UAU: 'Tyr', UAC: 'Tyr', UAA: 'STOP', UAG: 'STOP',
  UGU: 'Cys', UGC: 'Cys', UGA: 'STOP', UGG: 'Trp',
  CUU: 'Leu', CUC: 'Leu', CUA: 'Leu', CUG: 'Leu',
  CCU: 'Pro', CCC: 'Pro', CCA: 'Pro', CCG: 'Pro',
  CAU: 'His', CAC: 'His', CAA: 'Gln', CAG: 'Gln',
  CGU: 'Arg', CGC: 'Arg', CGA: 'Arg', CGG: 'Arg',
  AUU: 'Ile', AUC: 'Ile', AUA: 'Ile', AUG: 'Met',
  ACU: 'Thr', ACC: 'Thr', ACA: 'Thr', ACG: 'Thr',
  AAU: 'Asn', AAC: 'Asn', AAA: 'Lys', AAG: 'Lys',
  AGU: 'Ser', AGC: 'Ser', AGA: 'Arg', AGG: 'Arg',
  GUU: 'Val', GUC: 'Val', GUA: 'Val', GUG: 'Val',
  GCU: 'Ala', GCC: 'Ala', GCA: 'Ala', GCG: 'Ala',
  GAU: 'Asp', GAC: 'Asp', GAA: 'Glu', GAG: 'Glu',
  GGU: 'Gly', GGC: 'Gly', GGA: 'Gly', GGG: 'Gly',
};

export type CodonResult = {
  index: number;
  dna: string;
  mrna: string;
  aminoAcid: string;
  wildAminoAcid: string;
  mutation: MutationClass;
  truncated: boolean;
};

/** Translate 15-base coding strand into 5 codons and classify any mutation against wild-type. */
export function translateSequence(
  coding: readonly DnaBase[],
  wildType: readonly DnaBase[],
): CodonResult[] {
  const out: CodonResult[] = [];
  let stopped = false;
  const count = Math.floor(coding.length / 3);
  for (let c = 0; c < count; c += 1) {
    const i = c * 3;
    const dna = `${coding[i]}${coding[i + 1]}${coding[i + 2]}`;
    const wildDna = `${wildType[i]}${wildType[i + 1]}${wildType[i + 2]}`;
    const mrna = `${dnaToMrnaBase(coding[i])}${dnaToMrnaBase(coding[i + 1])}${dnaToMrnaBase(coding[i + 2])}`;
    const wildMrna = `${dnaToMrnaBase(wildType[i])}${dnaToMrnaBase(wildType[i + 1])}${dnaToMrnaBase(wildType[i + 2])}`;
    const aminoAcid = CODON_TABLE[mrna] ?? '???';
    const wildAminoAcid = CODON_TABLE[wildMrna] ?? '???';

    let mutation: MutationClass = 'wildtype';
    if (dna !== wildDna) {
      if (aminoAcid === 'STOP' && wildAminoAcid !== 'STOP') mutation = 'nonsense';
      else if (aminoAcid === wildAminoAcid) mutation = 'silent';
      else mutation = 'missense';
    }

    out.push({
      index: c,
      dna,
      mrna,
      aminoAcid,
      wildAminoAcid,
      mutation,
      truncated: stopped,
    });
    if (aminoAcid === 'STOP') stopped = true;
  }
  return out;
}

/** Cycle a codon through curated illustrative single-letter states:
 *  original → silent wobble synonym → missense substitution → premature STOP (when 1-step reachable) → original. */
export function nextCodonMutation(
  current: readonly [DnaBase, DnaBase, DnaBase],
  wild: readonly [DnaBase, DnaBase, DnaBase],
): [DnaBase, DnaBase, DnaBase] {
  const bases: readonly DnaBase[] = ['A', 'C', 'G', 'T'];
  const wildRna = `${dnaToMrnaBase(wild[0])}${dnaToMrnaBase(wild[1])}${dnaToMrnaBase(wild[2])}`;
  const wildAa = CODON_TABLE[wildRna];

  const keyOf = (t: readonly [DnaBase, DnaBase, DnaBase]) => `${t[0]}${t[1]}${t[2]}`;
  const candidates: Array<[DnaBase, DnaBase, DnaBase]> = [[wild[0], wild[1], wild[2]]];

  // 1. Find a 3rd-position wobble silent mutation
  for (const b of bases) {
    if (b === wild[2]) continue;
    const rna = `${dnaToMrnaBase(wild[0])}${dnaToMrnaBase(wild[1])}${dnaToMrnaBase(b)}`;
    if (CODON_TABLE[rna] === wildAa) {
      candidates.push([wild[0], wild[1], b]);
      break;
    }
  }

  // 2. Find an iconic missense mutation (e.g. GAG → GTG sickle-cell Glu→Val, or 2nd-base flip)
  for (const b of ['T', 'C', 'A', 'G'] as const) {
    if (b === wild[1]) continue;
    const rna = `${dnaToMrnaBase(wild[0])}${dnaToMrnaBase(b)}${dnaToMrnaBase(wild[2])}`;
    const aa = CODON_TABLE[rna];
    if (aa !== wildAa && aa !== 'STOP') {
      candidates.push([wild[0], b, wild[2]]);
      break;
    }
  }

  // 3. Find a 1-base premature STOP nonsense mutation if reachable (e.g. GAG → TAG, TGG → TGA)
  let foundStop = false;
  for (let pos = 0; pos < 3 && !foundStop; pos += 1) {
    for (const b of bases) {
      if (b === wild[pos]) continue;
      const trial: [DnaBase, DnaBase, DnaBase] = [wild[0], wild[1], wild[2]];
      trial[pos] = b;
      const rna = `${dnaToMrnaBase(trial[0])}${dnaToMrnaBase(trial[1])}${dnaToMrnaBase(trial[2])}`;
      if (CODON_TABLE[rna] === 'STOP') {
        candidates.push(trial);
        foundStop = true;
        break;
      }
    }
  }

  const curKey = keyOf(current);
  const idx = candidates.findIndex((c) => keyOf(c) === curKey);
  return candidates[(idx + 1) % candidates.length];
}

export type HelixNode = {
  bp: number;
  y: number;
  /** Left & right backbone projected x positions (mm) */
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  /** Unzipping separation 0 (double-stranded helix) .. 1 (open transcription bubble) */
  unzip: number;
};

/** Project 15 base pairs of B-form DNA (10.5 bp/turn, asymmetric 2.18 rad groove offset)
 *  with a smooth RNA-polymerase unzipping bubble around `unzipCursor` ∈ [0, 15]. */
export function projectHelix(
  bpCount: number,
  spinRad: number,
  unzipCursor: number,
  centerX: number,
  topY: number,
  stepY: number,
  radius: number,
): HelixNode[] {
  const twistPerBp = (2 * Math.PI) / 10.5;
  const grooveOffset = 2.18; // real B-DNA minor vs major groove asymmetry!
  const nodes: HelixNode[] = [];

  for (let i = 0; i < bpCount; i += 1) {
    const theta = spinRad + i * twistPerBp;
    // Open bubble centered around unzipCursor (smooth Gaussian separation + gentle wake behind)
    const distToPol = i - unzipCursor;
    const bubble = unzipCursor > 0.15 ? Math.exp(-Math.pow(distToPol / 2.6, 2)) : 0;
    const unzippedSpread = bubble * 10.5;

    const rawX1 = Math.cos(theta) * radius;
    const rawZ1 = Math.sin(theta);
    const rawX2 = Math.cos(theta + grooveOffset) * radius;
    const rawZ2 = Math.sin(theta + grooveOffset);

    // As the bubble opens, strands uncoil slightly into flat readable left/right lanes
    const x1 = centerX + rawX1 * (1 - bubble * 0.55) - unzippedSpread;
    const x2 = centerX + rawX2 * (1 - bubble * 0.55) + unzippedSpread;

    nodes.push({
      bp: i,
      y: topY + i * stepY,
      x1,
      z1: rawZ1 * (1 - bubble * 0.7),
      x2,
      z2: rawZ2 * (1 - bubble * 0.7),
      unzip: bubble,
    });
  }
  return nodes;
}
