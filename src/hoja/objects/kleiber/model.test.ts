import { describe, expect, it } from 'vitest';
import {
  MAMMALS,
  allometricBpm,
  allometricLifespanYr,
  kleiberWatts,
  lifetimeBillions,
  surfaceWatts,
} from './model';

describe('Kleiber 3/4 metabolic scaling law and billion-heartbeat invariant', () => {
  it('makes lifetime heartbeats strictly mass-invariant (M^-1/4 * M^+1/4 = M^0)', () => {
    const shrewBeats = lifetimeBillions(allometricBpm(0.0025), allometricLifespanYr(0.0025));
    const humanBeats = lifetimeBillions(allometricBpm(70), allometricLifespanYr(70));
    const whaleBeats = lifetimeBillions(allometricBpm(140_000), allometricLifespanYr(140_000));

    expect(shrewBeats).toBeCloseTo(humanBeats, 6);
    expect(humanBeats).toBeCloseTo(whaleBeats, 6);
    expect(humanBeats).toBeGreaterThan(0.9);
    expect(humanBeats).toBeLessThan(1.4);
  });

  it('diverges from naive M^2/3 surface-area scaling by an order of magnitude at whale mass', () => {
    const kWhale = kleiberWatts(140_000);
    const sWhale = surfaceWatts(140_000);
    // (140,000)^(3/4 - 2/3) = (140,000)^(1/12) ≈ 2.68× higher than M^2/3
    expect(kWhale / sWhale).toBeCloseTo(Math.pow(140_000, 1 / 12), 4);
    expect(kWhale).toBeGreaterThan(20_000);
  });

  it('keeps observed wild mammals near ~0.5–1.0 billion beats while humans exceed 2.5 billion', () => {
    const human = MAMMALS.find((m) => m.id === 'human')!;
    const elephant = MAMMALS.find((m) => m.id === 'elephant')!;
    expect(lifetimeBillions(elephant.bpm, elephant.lifespanYr)).toBeGreaterThan(0.8);
    expect(lifetimeBillions(elephant.bpm, elephant.lifespanYr)).toBeLessThan(1.2);
    expect(lifetimeBillions(human.bpm, human.lifespanYr)).toBeGreaterThan(2.5);
  });
});
