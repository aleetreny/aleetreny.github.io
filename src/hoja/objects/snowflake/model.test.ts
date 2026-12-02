import { describe, expect, it } from 'vitest';
import { PRESETS, crystalHabit } from './model';

describe('snow crystal habits', () => {
  it('labels every reference specimen with its own habit', () => {
    for (const [habit, cloud] of Object.entries(PRESETS)) expect(crystalHabit(cloud)).toBe(habit);
  });

  it('changes habit when only the vapour changes in either growth band', () => {
    expect(crystalHabit({ temp: -5, vapour: 0.08 })).toBe('column');
    expect(crystalHabit({ temp: -5, vapour: 0.23 })).toBe('needle');
    expect(crystalHabit({ temp: -15, vapour: 0.08 })).toBe('plate');
    expect(crystalHabit({ temp: -15, vapour: 0.19 })).toBe('dendrite');
  });
});
