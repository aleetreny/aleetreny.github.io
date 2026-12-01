// Quantitative Darwinian natural selection simulation inspired by Kettlewell's
// *Biston betularia* (peppered moth) industrial melanism experiment and the
// breeder's equation (R = h² · S).
//
// Each moth carries a heritable melanin trait g ∈ [0, 1] (0 = pale *typica*,
// 1 = dark *carbonaria*). Survival probability decreases smoothly with visual
// contrast |g - soot| against the birch bark environment. Survivors reproduce
// with heritability and small Gaussian mutation, driving the population mean
// toward the shifting environment.

export const MOTH_COUNT = 24;
export const HISTORY_MAX = 64;
export const DEFAULT_SOOT = 0.15;
export const MUTATION_SD = 0.075;

export type Moth = {
  id: number;
  /** Normalized position in the bark arena (0.08..0.92) */
  x: number;
  y: number;
  /** Slight organic resting tilt (radians) */
  angle: number;
  /** Heritable melanin darkness 0 (pale typica) .. 1 (melanic carbonaria) */
  trait: number;
  /** Wing scale variation 0.88..1.14 */
  scale: number;
};

export type HistorySample = {
  gen: number;
  meanTrait: number;
  sdTrait: number;
  soot: number;
};

export type PopulationState = {
  generation: number;
  moths: Moth[];
  history: HistorySample[];
  huntedByUser: number;
  rngState: number;
};

function nextRand(state: PopulationState): number {
  let x = state.rngState | 0;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  state.rngState = x;
  return ((x >>> 0) % 100000) / 100000;
}

function nextGaussian(state: PopulationState): number {
  const u1 = Math.max(1e-5, nextRand(state));
  const u2 = nextRand(state);
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

const clamp01 = (v: number) => Math.max(0.02, Math.min(0.98, v));

/** Relative survival fitness of a moth of melanin `trait` against bark darkness `soot`. */
export function mothFitness(trait: number, soot: number): number {
  const contrast = Math.abs(trait - soot);
  // Gaussian stabilizing camouflage fitness with nonzero floor so rare alleles persist
  return 0.12 + 0.88 * Math.exp(-contrast * contrast * 6.5);
}

/** Mean and standard deviation of melanin trait across the living population. */
export function populationStats(moths: readonly Moth[]): { mean: number; sd: number } {
  if (moths.length === 0) return { mean: 0.5, sd: 0 };
  let sum = 0;
  for (let i = 0; i < moths.length; i += 1) sum += moths[i].trait;
  const mean = sum / moths.length;
  let sq = 0;
  for (let i = 0; i < moths.length; i += 1) {
    const d = moths[i].trait - mean;
    sq += d * d;
  }
  return { mean, sd: Math.sqrt(sq / moths.length) };
}

function placeMoths(state: PopulationState, traits: readonly number[]): Moth[] {
  // Stratified jittered positions so moths spread naturally across the bark without piling up
  const cols = 6;
  const rows = 4;
  const out: Moth[] = [];
  for (let i = 0; i < traits.length; i += 1) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = 0.09 + ((col + 0.22 + nextRand(state) * 0.56) / cols) * 0.82;
    const y = 0.11 + ((row + 0.22 + nextRand(state) * 0.56) / rows) * 0.78;
    out.push({
      id: state.generation * 100 + i,
      x,
      y,
      angle: (nextRand(state) - 0.5) * 0.85,
      trait: clamp01(traits[i]),
      scale: 0.88 + nextRand(state) * 0.24,
    });
  }
  return out;
}

export function createPopulation(initialSoot = DEFAULT_SOOT, seed = 1859): PopulationState {
  const state: PopulationState = {
    generation: 1,
    moths: [],
    history: [],
    huntedByUser: 0,
    rngState: seed | 1,
  };

  // Start mostly pale (pre-industrial 1840) with natural standing variation (few dark mutants!)
  const traits: number[] = [];
  for (let i = 0; i < MOTH_COUNT; i += 1) {
    const base = i < 4 ? 0.62 + nextRand(state) * 0.28 : 0.1 + nextRand(state) * 0.26;
    traits.push(clamp01(base));
  }
  state.moths = placeMoths(state, traits);
  const { mean, sd } = populationStats(state.moths);
  state.history.push({ gen: 1, meanTrait: mean, sdTrait: sd, soot: initialSoot });
  return state;
}

/** Advance one full Darwinian generation: camouflage-weighted survival + heritable reproduction + mutation. */
export function stepGeneration(state: PopulationState, soot: number) {
  const weights = state.moths.map((m) => mothFitness(m.trait, soot));
  let totalW = 0;
  for (let i = 0; i < weights.length; i += 1) totalW += weights[i];

  const pickParent = (): Moth => {
    let r = nextRand(state) * totalW;
    for (let i = 0; i < state.moths.length; i += 1) {
      r -= weights[i];
      if (r <= 0) return state.moths[i];
    }
    return state.moths[state.moths.length - 1];
  };

  const nextTraits: number[] = [];
  for (let i = 0; i < MOTH_COUNT; i += 1) {
    const p1 = pickParent();
    const p2 = pickParent();
    // Sexual mid-parent heritability + Gaussian mutation
    const childTrait = clamp01((p1.trait + p2.trait) * 0.5 + nextGaussian(state) * MUTATION_SD);
    nextTraits.push(childTrait);
  }

  state.generation += 1;
  state.moths = placeMoths(state, nextTraits);
  const { mean, sd } = populationStats(state.moths);
  state.history.push({ gen: state.generation, meanTrait: mean, sdTrait: sd, soot });
  if (state.history.length > HISTORY_MAX) state.history.shift();
}

/** Visitor hunts a specific moth by clicking it: removes it and immediately spawns one offspring
 *  from the surviving pool, letting the visitor personally drive selection! */
export function huntMothAt(state: PopulationState, index: number, soot: number): boolean {
  if (index < 0 || index >= state.moths.length || state.moths.length < 2) return false;
  const survivors = state.moths.filter((_, i) => i !== index);
  const p1 = survivors[Math.floor(nextRand(state) * survivors.length)];
  const p2 = survivors[Math.floor(nextRand(state) * survivors.length)];
  const childTrait = clamp01((p1.trait + p2.trait) * 0.5 + nextGaussian(state) * MUTATION_SD);

  // Replace hunted slot with newborn offspring perched cleanly elsewhere
  const slot = state.moths[index];
  state.moths[index] = {
    id: state.generation * 1000 + state.huntedByUser + 1,
    x: 0.1 + nextRand(state) * 0.8,
    y: 0.12 + nextRand(state) * 0.76,
    angle: (nextRand(state) - 0.5) * 0.85,
    trait: childTrait,
    scale: slot.scale,
  };
  state.huntedByUser += 1;
  state.generation += 1;
  const { mean, sd } = populationStats(state.moths);
  state.history.push({ gen: state.generation, meanTrait: mean, sdTrait: sd, soot });
  if (state.history.length > HISTORY_MAX) state.history.shift();
  return true;
}
