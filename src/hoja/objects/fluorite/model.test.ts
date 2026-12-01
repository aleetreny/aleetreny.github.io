import { describe, expect, it } from 'vitest';
import {
  CLEAVAGE_ANGLE_DEG,
  buildCaf2UnitCell,
  buildFluoriteFaces,
  rotateVec3,
} from './model';

describe('fluorite crystallography model', () => {
  it('builds the exact CaF2 Fm-3m unit cell with 14 FCC Ca2+, 8 F-, and 32 tetrahedral bonds', () => {
    const cell = buildCaf2UnitCell();
    const ca = cell.sites.filter((s) => s.ion === 'Ca');
    const fl = cell.sites.filter((s) => s.ion === 'F');
    expect(ca).toHaveLength(14);
    expect(fl).toHaveLength(8);
    // Each of the 8 F- ions sits inside a tetrahedron of 4 nearest Ca2+ ions -> 32 bonds
    expect(cell.bonds).toHaveLength(32);
    expect(CLEAVAGE_ANGLE_DEG).toBeCloseTo(54.7356, 3);
  });

  it('produces the 8-face octahedron core when cleaved and preserves vector length on 3D rotation', () => {
    const cleaved = buildFluoriteFaces(1.0);
    expect(cleaved.filter((f) => f.kind === 'octa')).toHaveLength(8);
    expect(cleaved.filter((f) => f.kind === 'cap-outer')).toHaveLength(0);

    const v = rotateVec3([1, 2, 3], 0.7, -0.4);
    expect(Math.hypot(v[0], v[1], v[2])).toBeCloseTo(Math.hypot(1, 2, 3), 8);
  });
});
