import { SPRING } from '../tokens';

type SpringSpec = (typeof SPRING)[keyof typeof SPRING];

export const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n));

/** Analytic damped oscillator. Retargeting changes only the equilibrium. */
export class Spring {
  velocity = 0;
  target: number;

  constructor(public value: number, private readonly spec: SpringSpec, private readonly critical = false) {
    this.target = value;
  }

  set(value: number) {
    this.target = this.value = value;
    this.velocity = 0;
  }

  get moving() {
    return this.value !== this.target || this.velocity !== 0;
  }

  step(dt: number, tolerance = 0.0001) {
    if (!this.moving || dt <= 0) return;
    const { mass, damping, stiffness } = this.spec;
    const natural = Math.sqrt(stiffness / mass);
    const decayRate = this.critical ? natural : damping / (2 * mass);
    const offset = this.value - this.target;
    const b = this.velocity + decayRate * offset;
    const decay = Math.exp(-decayRate * dt);
    const discriminant = decayRate ** 2 - natural ** 2;
    const rate = Math.sqrt(Math.abs(discriminant));
    let c = 1;
    let s = dt;
    if (rate > 1e-5) {
      c = discriminant > 0 ? Math.cosh(rate * dt) : Math.cos(rate * dt);
      s = (discriminant > 0 ? Math.sinh(rate * dt) : Math.sin(rate * dt)) / rate;
    }
    const wave = offset * c + b * s;
    this.value = this.target + decay * wave;
    this.velocity = decay * (offset * discriminant * s + b * c - decayRate * wave);
    if (Math.abs(this.value - this.target) < tolerance && Math.abs(this.velocity) < tolerance * Math.max(5, natural)) {
      this.set(this.target);
    }
  }
}

/** Mechanical stops give a zero derivative at either end of the legal arc.
 * The spring can keep its velocity even if the visitor reverses at a stop. */
export function jointAngle(travel: number): number {
  const p = clamp(travel);
  const stop = 0.11;
  if (p < stop) return Math.PI * p ** 2 / (2 * stop * (1 - stop));
  if (p > 1 - stop) return Math.PI * (1 - (1 - p) ** 2 / (2 * stop * (1 - stop)));
  return Math.PI * (p - stop / 2) / (1 - stop);
}
