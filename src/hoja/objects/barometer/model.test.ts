import { describe, expect, it } from 'vitest';
import {
  P_MAX,
  P_MIN,
  P_STD,
  airColumnTonnesPerM2,
  bellowsCompression,
  dialDegToPressure,
  pressureToDialDeg,
  tendencyLabel,
} from './model';

describe('malaga aneroid barometer model', () => {
  it('computes authentic overhead atmospheric mass (~10.33 t/m^2 at 1013.25 hPa)', () => {
    expect(airColumnTonnesPerM2(P_STD)).toBeCloseTo(10.332, 2);
    expect(bellowsCompression(P_MIN)).toBe(0);
    expect(bellowsCompression(P_MAX)).toBe(1);
  });

  it('inverts dial angle to pressure accurately and classifies pressure tendency', () => {
    for (const p of [970, 986, 1005, 1013.2, 1031, 1040]) {
      const deg = pressureToDialDeg(p);
      expect(dialDegToPressure(deg)).toBeCloseTo(p, 1);
    }
    expect(tendencyLabel(-3.5).en).toBe('Falling fast');
    expect(tendencyLabel(0).en).toBe('Steady');
    expect(tendencyLabel(3.0).en).toBe('Rising fast');
  });
});
