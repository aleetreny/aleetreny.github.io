import { describe, expect, it } from 'vitest';
import { readRoute } from './routes';

describe('renamed dossier slugs', () => {
  it('sends the old ScholarPulse link to Where Science Looks', () => {
    expect(readRoute('#/B3/scholar-pulse')).toEqual({ kind: 'face', face: 'B3', slug: 'where-science-looks' });
    expect(readRoute('#/B3/where-science-looks')).toEqual({ kind: 'face', face: 'B3', slug: 'where-science-looks' });
  });
});
