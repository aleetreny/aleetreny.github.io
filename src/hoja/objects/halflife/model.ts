// Stochastic radioactive decay & radiocarbon dating model.
// Each undecayed nucleus follows the memoryless exponential law:
//   P(decay in Δτ) = 1 - 2^(-Δτ),  where τ = t / t_1/2
// Expected survivors follow N(τ) = N0 * 2^(-τ).

export const SAMPLE_SIZE = 100;
export const MAX_HALF_LIVES = 4.5;

export type IsotopeId = 'c14' | 'i131' | 'k40';

export type IsotopeSpec = {
  id: IsotopeId;
  symbol: string;
  daughter: string;
  halfLifeValue: number;
  unitEs: string;
  unitEn: string;
  labelEs: string;
  labelEn: string;
};

export const ISOTOPES: Record<IsotopeId, IsotopeSpec> = {
  c14: {
    id: 'c14',
    symbol: '¹⁴C',
    daughter: '¹⁴N',
    halfLifeValue: 5730,
    unitEs: 'a',
    unitEn: 'yr',
    labelEs: 'Datación fósil',
    labelEn: 'Fossil dating',
  },
  i131: {
    id: 'i131',
    symbol: '¹³¹I',
    daughter: '¹³¹Xe',
    halfLifeValue: 8.02,
    unitEs: 'd',
    unitEn: 'd',
    labelEs: 'Trazador médico',
    labelEn: 'Medical tracer',
  },
  k40: {
    id: 'k40',
    symbol: '⁴⁰K',
    daughter: '⁴⁰Ar',
    halfLifeValue: 1.25,
    unitEs: 'Ga',
    unitEn: 'Gyr',
    labelEs: 'Rocas y plátanos',
    labelEn: 'Rocks & bananas',
  },
};

export type DecaySample = {
  /** 1 = undecayed parent atom, 0 = decayed daughter atom */
  alive: Uint8Array;
  /** Flash intensity [0..1] right after decay for visual recoil pulse */
  flash: Float32Array;
  /** Elapsed time in half-lives τ = t / t_1/2 */
  tau: number;
  /** Current surviving parent count */
  remaining: number;
  /** Empirical trace history: pairs of [tau, remaining] */
  history: Array<[number, number]>;
  /** Deterministic PRNG state (LCG) */
  seed: number;
};

export function expectedCount(tau: number, n0 = SAMPLE_SIZE): number {
  return n0 * Math.pow(2, -Math.max(0, tau));
}

export function stepDecayProbability(deltaTau: number): number {
  if (deltaTau <= 0) return 0;
  return 1 - Math.pow(2, -deltaTau);
}

/** Implied sample age from elapsed half-lives τ for the chosen isotope. */
export function formatElapsedAge(tau: number, iso: IsotopeSpec, lang: 'es' | 'en'): string {
  const val = tau * iso.halfLifeValue;
  const unit = lang === 'es' ? iso.unitEs : iso.unitEn;
  if (iso.id === 'c14') return `${Math.round(val).toLocaleString(lang === 'es' ? 'es-ES' : 'en-US')}\u2009${unit}`;
  return `${val.toFixed(2)}\u2009${unit}`;
}

export function createSample(seed = 20260414): DecaySample {
  const alive = new Uint8Array(SAMPLE_SIZE);
  alive.fill(1);
  return {
    alive,
    flash: new Float32Array(SAMPLE_SIZE),
    tau: 0,
    remaining: SAMPLE_SIZE,
    history: [[0, SAMPLE_SIZE]],
    seed: seed >>> 0,
  };
}

function nextRand(sample: DecaySample): number {
  sample.seed = (sample.seed * 1664525 + 1013904223) >>> 0;
  return sample.seed / 4294967296;
}

/** Advance decay by `deltaTau` half-lives; returns number of decay events this step. */
export function stepSample(sample: DecaySample, deltaTau: number, flashDecay = 0.08): number {
  if (deltaTau <= 0 || sample.tau >= MAX_HALF_LIVES) return 0;
  const dt = Math.min(deltaTau, MAX_HALF_LIVES - sample.tau);
  const p = stepDecayProbability(dt);
  let events = 0;

  for (let i = 0; i < SAMPLE_SIZE; i += 1) {
    if (sample.flash[i] > 0) {
      sample.flash[i] = Math.max(0, sample.flash[i] - flashDecay);
    }
    if (sample.alive[i] === 1 && nextRand(sample) < p) {
      sample.alive[i] = 0;
      sample.flash[i] = 1.0;
      sample.remaining -= 1;
      events += 1;
    }
  }

  sample.tau = Math.min(MAX_HALF_LIVES, sample.tau + dt);
  const last = sample.history[sample.history.length - 1];
  if (!last || events > 0 || sample.tau - last[0] >= 0.08) {
    sample.history.push([sample.tau, sample.remaining]);
    if (sample.history.length > 180) sample.history.shift();
  }
  return events;
}
