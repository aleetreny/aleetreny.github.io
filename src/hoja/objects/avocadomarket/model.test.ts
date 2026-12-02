import { describe, expect, it } from 'vitest';
import { SHOCKS, WEDGE, solveMarket } from './model';

describe('avocadomarket microeconomics model', () => {
  it('computes exact Marshallian equilibrium and deadweight loss under middlemen vs Frulogy', () => {
    const mid = solveMarket({ demandShift: 0, supplyShift: 0, mode: 'middlemen' });
    // Q_free = (9 - 1) / 0.16 = 50; Q_mid = (9 - 1 - 2.4) / 0.16 = 35
    expect(mid.qFree).toBeCloseTo(50, 6);
    expect(mid.qStar).toBeCloseTo(35, 6);
    expect(mid.pConsumer).toBeCloseTo(6.2, 6);
    expect(mid.pFarmer).toBeCloseTo(3.8, 6);
    expect(mid.pConsumer - mid.pFarmer).toBeCloseTo(WEDGE.middlemen, 6);
    expect(mid.deadweightLoss).toBeCloseTo(0.5 * 15 * 2.4, 6); // 18 k€

    const direct = solveMarket({ demandShift: 0, supplyShift: 0, mode: 'frulogy' });
    // Q_direct = (9 - 1 - 0.4) / 0.16 = 47.5
    expect(direct.qStar).toBeCloseTo(47.5, 6);
    expect(direct.pConsumer).toBeLessThan(mid.pConsumer);
    expect(direct.pFarmer).toBeGreaterThan(mid.pFarmer);
    expect(direct.deadweightLoss).toBeCloseTo(0.5 * 2.5 * 0.4, 6); // 0.5 k€
    expect(direct.farmerShare).toBeGreaterThan(0.9);
    expect(direct.farmerSurplusGainPct).toBeGreaterThan(80);
  });

  it('responds monotonically to drought and demand boom shocks without breaking bounds', () => {
    const base = solveMarket({ ...SHOCKS.normal, mode: 'frulogy' });
    const drought = solveMarket({ ...SHOCKS.drought, mode: 'frulogy' });
    const boom = solveMarket({ ...SHOCKS.boom, mode: 'frulogy' });

    // Drought raises prices and lowers traded quantity
    expect(drought.pConsumer).toBeGreaterThan(base.pConsumer);
    expect(drought.qStar).toBeLessThan(base.qStar);

    // Demand boom raises both price and traded quantity
    expect(boom.pConsumer).toBeGreaterThan(base.pConsumer);
    expect(boom.qStar).toBeGreaterThan(base.qStar);
  });

  it('handles extreme clamped shifts cleanly with non-negative surplus', () => {
    const collapsed = solveMarket({ demandShift: -99, supplyShift: 99, mode: 'middlemen' });
    expect(collapsed.qStar).toBeGreaterThanOrEqual(0);
    expect(collapsed.deadweightLoss).toBeGreaterThanOrEqual(0);
    expect(collapsed.consumerSurplus).toBeGreaterThanOrEqual(0);
    expect(collapsed.producerSurplus).toBeGreaterThanOrEqual(0);
  });
});
