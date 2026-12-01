import { describe, expect, it } from 'vitest';
import {
  DEFAULT_BPM,
  cardiacOutputLpm,
  ecgAtPhase,
  evaluateCardiacCycle,
  samplePolyline,
  strokeVolumeMl,
} from './model';

describe('anatomical heart Wiggers cardiac cycle model', () => {
  it('opens AV valves during diastolic filling and snaps them shut during ventricular ejection', () => {
    const filling = evaluateCardiacCycle(0.75);
    const ejection = evaluateCardiacCycle(0.36);

    expect(filling.avValveOpen).toBeGreaterThan(0.95);
    expect(filling.semilunarValveOpen).toBe(0);
    expect(ejection.avValveOpen).toBe(0);
    expect(ejection.semilunarValveOpen).toBeGreaterThan(0.95);
    expect(ejection.lvPressureMmHg).toBeGreaterThan(100);
    expect(ejection.aorticPressureMmHg).toBeGreaterThan(95);
  });

  it('produces a positive R-wave peak near QRS and physiological cardiac output', () => {
    const rPeak = ecgAtPhase(0.228);
    const baseline = ecgAtPhase(0.75);
    expect(rPeak).toBeGreaterThan(0.9);
    expect(Math.abs(baseline)).toBeLessThan(0.05);

    const restCo = cardiacOutputLpm(DEFAULT_BPM);
    const sprintCo = cardiacOutputLpm(160);
    expect(restCo).toBeGreaterThan(4.5);
    expect(restCo).toBeLessThan(6.5);
    expect(sprintCo).toBeGreaterThan(restCo * 1.8);
    expect(strokeVolumeMl(DEFAULT_BPM)).toBeGreaterThan(60);
  });

  it('samples spline trajectories smoothly at endpoints and midpoint', () => {
    const p0 = samplePolyline([[0, 0], [10, 0], [10, 10]], 0);
    const pm = samplePolyline([[0, 0], [10, 0], [10, 10]], 0.5);
    const p1 = samplePolyline([[0, 0], [10, 0], [10, 10]], 1);
    expect(p0.x).toBeCloseTo(0);
    expect(pm.x).toBeCloseTo(10);
    expect(pm.y).toBeCloseTo(0);
    expect(p1.y).toBeCloseTo(10);
  });
});
