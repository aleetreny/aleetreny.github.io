import { describe, expect, it } from 'vitest';
import { ALL_FACES, backOf, cellOf, faceId, RECTO_FACES, VERSO_FACES } from './ids';

describe('face ids', () => {
  it('names the recto like a map seen from the front', () => {
    expect(faceId('recto', 0, 0)).toBe('A1');
    expect(faceId('recto', 3, 3)).toBe('D4');
  });

  it('names the verso as seen after turning the sheet about its vertical axis', () => {
    expect(backOf('A1')).toBe('H1');
    expect(backOf('D4')).toBe('E4');
    expect(backOf('H1')).toBe('A1');
  });

  it('round-trips every face', () => {
    for (const id of ALL_FACES) {
      const { side, col, row } = cellOf(id);
      expect(faceId(side, col, row)).toBe(id);
      expect(backOf(backOf(id))).toBe(id);
    }
  });

  it('lists 16 faces a side, in reading order for that side', () => {
    expect(RECTO_FACES).toHaveLength(16);
    expect(VERSO_FACES).toHaveLength(16);
    expect(RECTO_FACES.slice(0, 4)).toEqual(['A1', 'B1', 'C1', 'D1']);
    expect(VERSO_FACES.slice(0, 4)).toEqual(['E1', 'F1', 'G1', 'H1']);
    expect(new Set(ALL_FACES).size).toBe(32);
  });
});
