import { describe, expect, it } from 'vitest';
import { readRoute } from './routes';

describe('renamed dossier slugs', () => {
  it('keeps both FireScope and Fireline Atlas links on the same project', () => {
    const project = { kind: 'face', face: 'D2', slug: 'fireline-atlas' };
    expect(readRoute('#/D2/firescope-3d')).toEqual(project);
    expect(readRoute('#/D2/fireline-atlas')).toEqual(project);
  });

  it('sends the old ScholarPulse link to Where Science Looks', () => {
    expect(readRoute('#/B3/scholar-pulse')).toEqual({ kind: 'face', face: 'B3', slug: 'where-science-looks' });
    expect(readRoute('#/B3/where-science-looks')).toEqual({ kind: 'face', face: 'B3', slug: 'where-science-looks' });
  });
});
