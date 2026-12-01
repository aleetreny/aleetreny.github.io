import { describe, expect, it } from 'vitest';
import {
  CODON_TABLE,
  GENE_PRESETS,
  nextCodonMutation,
  projectHelix,
  translateSequence,
  type DnaBase,
} from './model';

describe('DNA B-helix geometry and 64-codon genetic code', () => {
  it('covers all 64 RNA codons cleanly and translates real human beta-globin', () => {
    expect(Object.keys(CODON_TABLE)).toHaveLength(64);
    const hbb = GENE_PRESETS[0];
    const codons = translateSequence(hbb.coding, hbb.coding);
    expect(codons.map((c) => c.aminoAcid)).toEqual(['His', 'Leu', 'Thr', 'Pro', 'Glu']);
    expect(codons.every((c) => c.mutation === 'wildtype')).toBe(true);
  });

  it('classifies silent wobble, sickle-cell missense (Glu->Val), and premature STOP nonsense', () => {
    const wild = GENE_PRESETS[0].coding;
    // Silent wobble on codon 5: GAG -> GAA (both Glu)
    const silentSeq: DnaBase[] = [...wild];
    silentSeq[14] = 'A';
    expect(translateSequence(silentSeq, wild)[4].mutation).toBe('silent');

    // Sickle-cell missense on codon 5: GAG -> GTG (Glu -> Val)
    const missenseSeq: DnaBase[] = [...wild];
    missenseSeq[13] = 'T';
    const missenseRes = translateSequence(missenseSeq, wild)[4];
    expect(missenseRes.mutation).toBe('missense');
    expect(missenseRes.aminoAcid).toBe('Val');

    // Premature STOP on codon 1: CAC -> TAG (wait: let's test codon 5 GAG -> TAG)
    const stopSeq: DnaBase[] = [...wild];
    stopSeq[12] = 'T';
    expect(translateSequence(stopSeq, wild)[4].mutation).toBe('nonsense');
    expect(translateSequence(stopSeq, wild)[4].aminoAcid).toBe('STOP');

    // Curated single-click mutation cycle reaches silent -> missense -> nonsense
    const w5: [DnaBase, DnaBase, DnaBase] = ['G', 'A', 'G'];
    const m1 = nextCodonMutation(w5, w5);
    const m2 = nextCodonMutation(m1, w5);
    const m3 = nextCodonMutation(m2, w5);
    expect(m1.join('')).toBe('GAA');
    expect(m2.join('')).toBe('GTG');
    expect(m3.join('')).toBe('TAG');
  });

  it('widens the transcription bubble locally around the RNA polymerase cursor', () => {
    const closed = projectHelix(15, 0, 0, 26, 10, 5.5, 11);
    const open = projectHelix(15, 0, 7, 26, 10, 5.5, 11);
    expect(open[7].unzip).toBeGreaterThan(0.95);
    expect(Math.abs(open[7].x2 - open[7].x1)).toBeGreaterThan(Math.abs(closed[7].x2 - closed[7].x1));
  });
});
