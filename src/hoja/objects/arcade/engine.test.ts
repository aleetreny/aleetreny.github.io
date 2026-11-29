import { describe, expect, it } from 'vitest';
import {
  SOFTENING,
  createGameState,
  gravityAccel,
  mechanicalEnergy,
  stepGame,
  verletStep,
  type GravityMass,
} from './engine';

describe('arcade Newtonian gravity integrator & game rules', () => {
  it('conserves mechanical energy along a bound orbit under Velocity Verlet', () => {
    const central: GravityMass[] = [{ id: 1, x: 31, y: 28, vx: 0, vy: 0, r: 3, mu: 1400 }];
    // Elliptical bound orbit around (31, 28) at initial radius 15 mm.
    const r0 = 15;
    const vCirc = Math.sqrt(1400 / Math.hypot(r0, SOFTENING));
    let body = { x: 31 + r0, y: 28, vx: 0, vy: vCirc * 0.82 };

    const e0 = mechanicalEnergy(body, central);
    expect(e0).toBeLessThan(0); // Bound elliptical orbit.

    const dt = 1 / 60;
    let maxRelDrift = 0;
    for (let i = 0; i < 600; i += 1) {
      body = verletStep(body, central, 0, 0, dt);
      const e = mechanicalEnergy(body, central);
      const rel = Math.abs((e - e0) / e0);
      if (rel > maxRelDrift) maxRelDrift = rel;
    }

    // Velocity Verlet exhibits bounded symplectic oscillation (< 0.5% relative error over 10 s).
    expect(maxRelDrift).toBeLessThan(0.005);
    const eFinal = mechanicalEnergy(body, central);
    expect(Math.abs((eFinal - e0) / e0)).toBeLessThan(0.005);
  });

  it('obeys softened inverse-square attraction pointing toward each mass', () => {
    const mass: GravityMass[] = [{ id: 1, x: 40, y: 20, vx: 0, vy: 0, r: 3, mu: 1000 }];
    const near = gravityAccel(30, 20, mass);
    const far = gravityAccel(20, 20, mass);

    // Force points strictly in +x toward the mass.
    expect(near.ax).toBeGreaterThan(0);
    expect(near.ay).toBeCloseTo(0, 8);
    expect(far.ax).toBeGreaterThan(0);

    // At 2× distance (r = 20 vs 10, softening = 2.4), ratio is close to 4×.
    const expectedRatio = Math.pow((20 * 20 + SOFTENING * SOFTENING) / (10 * 10 + SOFTENING * SOFTENING), 1.5) / 2;
    expect(near.ax / far.ax).toBeCloseTo(expectedRatio, 5);
  });

  it('collects orbital samples to restore fuel and detects mass core impacts', () => {
    const base = createGameState(42, 'playing');
    const collecting = {
      ...base,
      probe: { ...base.probe, x: 20, y: 20, vx: 0, vy: 0, fuel: 0.5 },
      masses: [{ id: 1, x: 55, y: 50, vx: 0, vy: 0, r: 3, mu: 100 }],
      pods: [{ id: 2, x: 21, y: 20, vx: 0, vy: 0, phase: 0 }],
    };

    const afterCollect = stepGame(collecting, { tx: 0, ty: 0 }, 0.016);
    expect(afterCollect.samples).toBe(1);
    expect(afterCollect.probe.fuel).toBeGreaterThan(0.7);
    expect(afterCollect.probe.fuel).toBeLessThanOrEqual(1);

    const colliding = {
      ...base,
      probe: { ...base.probe, x: 31, y: 28, vx: 0, vy: 0 },
      masses: [{ id: 1, x: 32, y: 28, vx: 0, vy: 0, r: 4, mu: 500 }],
    };
    const afterHit = stepGame(colliding, { tx: 0, ty: 0 }, 0.016);
    expect(afterHit.status).toBe('over');
    expect(afterHit.reason).toBe('impact');

    // Zero dt produces no mutation.
    expect(stepGame(base, { tx: 1, ty: 0 }, 0)).toBe(base);
  });
});
