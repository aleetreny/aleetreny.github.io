import { describe, expect, it } from 'vitest';
import {
  BULB_BOT_Y,
  DEFAULT_BEVERLOO,
  NECK_Y,
  REPOSE_DEG,
  SAND_CAPACITY_AREA,
  innerRadiusAt,
  TAN_REPOSE,
  TARGET_DURATION_S,
  beverlooRate,
  fractionalFlowRate,
  lowerHeapApexY,
  lowerSurfaceY,
  remainingSeconds,
  stepSandFraction,
  upperCraterGeometry,
  upperSurfaceY,
} from './beverloo';

describe('hourglass Beverloo flow & granular geometry', () => {
  it('drains a full run in 60.0 s when stepped at 60 Hz', () => {
    let f = 1;
    const dt = 1 / 60;
    let elapsed = 0;

    while (f > 0 && elapsed < 75) {
      f = stepSandFraction(f, dt, DEFAULT_BEVERLOO);
      elapsed += dt;
    }

    expect(f).toBe(0);
    expect(elapsed).toBeGreaterThan(TARGET_DURATION_S - 0.15);
    expect(elapsed).toBeLessThan(TARGET_DURATION_S + 0.15);
    expect(remainingSeconds(1, DEFAULT_BEVERLOO)).toBeCloseTo(60, 2);
    expect(remainingSeconds(0.5, DEFAULT_BEVERLOO)).toBeCloseTo(30.45, 1);
  });

  it('follows Beverloo scaling Q ∝ √g · (D − k·d)^(5/2) and constant head-independent rate', () => {
    const qBase = beverlooRate(DEFAULT_BEVERLOO);
    const qQuadG = beverlooRate({ ...DEFAULT_BEVERLOO, g: DEFAULT_BEVERLOO.g * 4 });
    expect(qQuadG / qBase).toBeCloseTo(2, 6);

    const eff = DEFAULT_BEVERLOO.orificeDiameter - DEFAULT_BEVERLOO.k * DEFAULT_BEVERLOO.grainDiameter;
    const qDoubleEff = beverlooRate({
      ...DEFAULT_BEVERLOO,
      orificeDiameter: DEFAULT_BEVERLOO.k * DEFAULT_BEVERLOO.grainDiameter + eff * 2,
    });
    expect(qDoubleEff / qBase).toBeCloseTo(Math.pow(2, 2.5), 6);

    // Janssen effect: discharge rate at 80% full equals discharge rate at 20% full
    expect(fractionalFlowRate(0.8)).toBeCloseTo(fractionalFlowRate(0.2), 8);
    // Tapers smoothly below tailFraction
    expect(fractionalFlowRate(0.004)).toBeLessThan(fractionalFlowRate(0.2));
  });

  it('forms a 34° lower heap and a draining upper crater', () => {
    expect(REPOSE_DEG).toBe(34);
    const apex = lowerHeapApexY(0.5);
    expect(apex).toBeLessThan(BULB_BOT_Y - 12);
    expect(apex).toBeGreaterThan(NECK_Y);

    // Slope along the free cone flank matches tan(34°)
    const y0 = lowerSurfaceY(0, apex);
    const y5 = lowerSurfaceY(5, apex);
    expect((y5 - y0) / 5).toBeCloseTo(TAN_REPOSE, 4);

    // Upper draining surface dips down at the centre (crater)
    const crater = upperCraterGeometry(0.5);
    const yWall = upperSurfaceY(16, crater.rimY, crater.craterTan);
    const yCentre = upperSurfaceY(0, crater.rimY, crater.craterTan);
    expect(yCentre).toBeGreaterThan(yWall);
    expect(yCentre).toBeLessThanOrEqual(NECK_Y);
  });
  it('matches the tuned physical neck diameter and conserves projected sand area', () => {
    expect(beverlooRate()).toBeCloseTo(304.5, 6);
    expect(2 * innerRadiusAt(NECK_Y)).toBeCloseTo(DEFAULT_BEVERLOO.orificeDiameter, 8);
    const integrate = (lo: number, hi: number, width: (y: number) => number) => {
      const dy = (hi - lo) / 2048;
      return Array.from({ length: 2048 }, (_, i) => width(lo + (i + 0.5) * dy) * dy)
        .reduce((sum, area) => sum + area, 0);
    };
    for (const top of [0, 0.0005, 0.01, 0.25, 0.5, 0.75, 0.96, 0.9995, 1]) {
      const crater = upperCraterGeometry(top);
      const rimR = innerRadiusAt(crater.rimY);
      const upper = integrate(crater.rimY, NECK_Y, (y) => {
        const hole = Math.max(0, rimR - (y - crater.rimY) / crater.craterTan);
        return 2 * Math.max(0, innerRadiusAt(y) - hole);
      });
      const apex = lowerHeapApexY(1 - top);
      const lower = integrate(apex, BULB_BOT_Y, (y) => 2 * Math.min(innerRadiusAt(y), (y - apex) / TAN_REPOSE));
      expect(Math.abs(upper / SAND_CAPACITY_AREA - top)).toBeLessThan(0.001);
      expect(Math.abs(lower / SAND_CAPACITY_AREA - (1 - top))).toBeLessThan(0.001);
    }
  });

});
