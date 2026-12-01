import { describe, expect, it } from 'vitest';
import { HARMONOGRAPH_PRESETS, MAX_DRAW_SECONDS, evaluateHarmonograph } from './model';

describe('harmonograph damped oscillator model', () => {
  it('stays strictly bounded inside the paper platter radius for all presets', () => {
    const r = 31;
    for (const preset of Object.values(HARMONOGRAPH_PRESETS)) {
      for (let t = 0; t <= MAX_DRAW_SECONDS; t += 0.05) {
        const pt = evaluateHarmonograph(preset, t, r);
        expect(Math.abs(pt.x)).toBeLessThanOrEqual(r + 0.01);
        expect(Math.abs(pt.y)).toBeLessThanOrEqual(r + 0.01);
      }
    }
  });

  it('decays smoothly toward the origin over time', () => {
    const preset = HARMONOGRAPH_PRESETS.fifth;
    const early = evaluateHarmonograph(preset, 0, 31);
    const late = evaluateHarmonograph(preset, MAX_DRAW_SECONDS, 31);
    expect(late.ampFraction).toBeLessThan(early.ampFraction * 0.4);
  });
});
