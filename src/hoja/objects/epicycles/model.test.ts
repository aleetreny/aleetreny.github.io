import { describe, expect, it } from 'vitest';
import { SAMPLE_N, computeDft, energyCaptured, evaluateEpicycles, presetCurve } from './model';

describe('fourier epicycles DFT synthesis', () => {
  it('satisfies Parseval’s identity and reconstructs every sample point with full harmonics', () => {
    const curve = presetCurve('square', 25, SAMPLE_N);
    const harmonics = computeDft(curve);

    const timeEnergy = curve.reduce((acc, p) => acc + p.x * p.x + p.y * p.y, 0) / curve.length;
    const freqEnergy = harmonics.reduce((acc, h) => acc + h.amp * h.amp, 0);
    expect(freqEnergy).toBeCloseTo(timeEnergy, 8);
    expect(energyCaptured(harmonics, harmonics.length)).toBeCloseTo(1, 10);

    for (let i = 0; i < curve.length; i += 1) {
      const { tip } = evaluateEpicycles(harmonics, harmonics.length, i / curve.length);
      expect(tip.x).toBeCloseTo(curve[i].x, 6);
      expect(tip.y).toBeCloseTo(curve[i].y, 6);
    }
  });

  it('represents an even-length Nyquist mode with the negative frequency', () => {
    const harmonics = computeDft([1, -1, 1, -1].map((x) => ({ x, y: 0 })));
    expect(harmonics[0].freq).toBe(-2);
    expect(evaluateEpicycles(harmonics, 1, 1 / 8).tip.y).toBeCloseTo(-1);
    expect(evaluateEpicycles([], 1, 0).tip).toEqual({ x: 0, y: 0 });
  });

  it('captures >95% of energy with very few harmonics and orders amplitudes monotonically', () => {
    const harmonics = computeDft(presetCurve('trefoil', 25, SAMPLE_N));
    for (let i = 1; i < harmonics.length; i += 1) {
      expect(harmonics[i - 1].amp).toBeGreaterThanOrEqual(harmonics[i].amp);
    }
    expect(energyCaptured(harmonics, 4)).toBeGreaterThan(0.99);
  });
});
