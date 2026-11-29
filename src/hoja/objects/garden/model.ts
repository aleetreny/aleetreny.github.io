// Deterministic botanical growth models for the 6-cell seed tray:
//   1. Bracketed L-systems (top-down branching Mediterranean herbs)
//   2. Vogel golden-angle phyllotaxis (θ = π(3 − √5) ≈ 137.507764°, r = c√n)
//   3. Water-limited Michaelis–Menten logistic growth ODE.

import { mulberry32 } from '../../../lib/world/rng';

/** Exact golden angle in radians: π(3 − √5) ≈ 2.39996323 rad ≈ 137.507764°. */
export const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

export type SpecimenModel = 'lsystem' | 'phyllotaxis';

export type SpecimenDef = {
  id: string;
  cellCode: string;
  latin: string;
  name: { es: string; en: string };
  model: SpecimenModel;
  /** Growth rate constant (1 / s) when fully watered. */
  growthRate: number;
  /** Moisture evaporation decay constant (1 / s). */
  evapRate: number;
  /** Initial resting maturity so the tray reads as alive immediately. */
  initialAge: number;
  /** L-system parameters (when model === 'lsystem'). */
  lsystem?: {
    axiom: string;
    rules: Record<string, string>;
    iterations: number;
    angleDeg: number;
    spokes: number;
    lengthDecay: number;
  };
  /** Phyllotaxis parameters (when model === 'phyllotaxis'). */
  phyllotaxis?: {
    maxCount: number;
    leafAspect: number;
    form: 'rosette' | 'capitulum' | 'foliage';
  };
};

export const SPECIMENS: readonly SpecimenDef[] = [
  {
    id: 'rosmarinus',
    cellCode: 'A1',
    latin: 'Rosmarinus',
    name: { es: 'Romero', en: 'Rosemary' },
    model: 'lsystem',
    growthRate: 0.068,
    evapRate: 0.042,
    initialAge: 0.62,
    lsystem: {
      axiom: 'X',
      rules: { X: 'F[+X][-X]FX', F: 'FF' },
      iterations: 3,
      angleDeg: 28,
      spokes: 5,
      lengthDecay: 0.74,
    },
  },
  {
    id: 'aeonium',
    cellCode: 'B1',
    latin: 'Aeonium',
    name: { es: 'Siempreviva', en: 'Aeonium' },
    model: 'phyllotaxis',
    growthRate: 0.056,
    evapRate: 0.032,
    initialAge: 0.58,
    phyllotaxis: {
      maxCount: 55,
      leafAspect: 0.54,
      form: 'rosette',
    },
  },
  {
    id: 'lavandula',
    cellCode: 'C1',
    latin: 'Lavandula',
    name: { es: 'Lavanda', en: 'Lavender' },
    model: 'lsystem',
    growthRate: 0.064,
    evapRate: 0.045,
    initialAge: 0.6,
    lsystem: {
      axiom: 'X',
      rules: { X: 'F[+L][-L]F[+X][-X]FX', F: 'F', L: 'F' },
      iterations: 3,
      angleDeg: 30,
      spokes: 5,
      lengthDecay: 0.76,
    },
  },
  {
    id: 'helianthus',
    cellCode: 'A2',
    latin: 'Helianthus',
    name: { es: 'Girasol', en: 'Sunflower' },
    model: 'phyllotaxis',
    growthRate: 0.058,
    evapRate: 0.05,
    initialAge: 0.56,
    phyllotaxis: {
      maxCount: 89,
      leafAspect: 0.72,
      form: 'capitulum',
    },
  },
  {
    id: 'thymus',
    cellCode: 'B2',
    latin: 'Thymus',
    name: { es: 'Tomillo', en: 'Thyme' },
    model: 'lsystem',
    growthRate: 0.07,
    evapRate: 0.04,
    initialAge: 0.64,
    lsystem: {
      axiom: 'X',
      rules: { X: 'F[+X][-X]F[+X]X', F: 'F' },
      iterations: 3,
      angleDeg: 25,
      spokes: 4,
      lengthDecay: 0.78,
    },
  },
  {
    id: 'lactuca',
    cellCode: 'C2',
    latin: 'Lactuca',
    name: { es: 'Lechuga', en: 'Lettuce' },
    model: 'phyllotaxis',
    growthRate: 0.068,
    evapRate: 0.056,
    initialAge: 0.62,
    phyllotaxis: {
      maxCount: 42,
      leafAspect: 0.78,
      form: 'foliage',
    },
  },
];

export type CellState = {
  specimenId: string;
  seed: number;
  /** Developmental maturity in [0, 1]. */
  age: number;
  /** Soil moisture in [0, 1]. */
  moisture: number;
  /** Count of waterings in this session. */
  waterings: number;
  /** Active ripple progress in [0, 1] when > 0, else 0. */
  ripple: number;
};

/** Pure deterministic L-system string rewriter. */
export function expandLSystem(
  axiom: string,
  rules: Record<string, string>,
  iterations: number,
): string {
  let current = axiom;
  const steps = Math.max(0, Math.min(6, Math.floor(iterations)));
  for (let i = 0; i < steps; i += 1) {
    let next = '';
    for (let j = 0; j < current.length; j += 1) {
      const ch = current[j];
      next += rules[ch] ?? ch;
    }
    current = next;
  }
  return current;
}

export type BranchSegment = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  depth: number;
  /** Local developmental completion in (0, 1]. */
  growth: number;
  /** True when segment is a terminal shoot / apical tip. */
  tip: boolean;
};

/**
 * Interpret a specimen's L-system as top-down radial branching segments inside
 * `maxRadiusMm`, smoothly revealed by `age ∈ [0, 1]`. Deterministic per seed.
 */
export function buildLSystemSegments(
  spec: SpecimenDef,
  seed: number,
  age: number,
  maxRadiusMm: number,
): BranchSegment[] {
  const cfg = spec.lsystem;
  if (!cfg || age <= 0.001 || maxRadiusMm <= 0) return [];

  const clampedAge = Math.max(0, Math.min(1, age));
  const sentence = expandLSystem(cfg.axiom, cfg.rules, cfg.iterations);
  const rand = mulberry32((seed >>> 0) || 1);
  const basePhase = rand() * Math.PI * 2;
  const delta = (cfg.angleDeg * Math.PI) / 180;

  // First pass: trace unit-scale geometry to normalize maximum radial extent.
  type RawSeg = {
    x1: number; y1: number; x2: number; y2: number;
    depth: number; order: number; tip: boolean;
  };
  const raw: RawSeg[] = [];
  let maxDist = 0.001;
  let maxOrder = 1;

  for (let s = 0; s < cfg.spokes; s += 1) {
    const spokeAngle = basePhase + (s / cfg.spokes) * Math.PI * 2 + (rand() - 0.5) * 0.25;
    let x = 0;
    let y = 0;
    let heading = spokeAngle;
    let depth = 0;
    let order = 0;
    const stack: Array<{ x: number; y: number; heading: number; depth: number; order: number }> = [];

    for (let i = 0; i < sentence.length; i += 1) {
      const ch = sentence[i];
      if (ch === 'F') {
        const stepLen = Math.pow(cfg.lengthDecay, depth) * (0.86 + rand() * 0.28);
        const wobble = (rand() - 0.5) * 0.12;
        heading += wobble;
        const nx = x + Math.cos(heading) * stepLen;
        const ny = y + Math.sin(heading) * stepLen;
        const nextChar = sentence[i + 1];
        const tip = nextChar === ']' || nextChar === 'X' || nextChar === undefined;
        raw.push({ x1: x, y1: y, x2: nx, y2: ny, depth, order, tip });
        const dist = Math.hypot(nx, ny);
        if (dist > maxDist) maxDist = dist;
        if (order + 1 > maxOrder) maxOrder = order + 1;
        x = nx;
        y = ny;
        order += 1;
      } else if (ch === '+') {
        heading += delta * (0.88 + rand() * 0.24);
      } else if (ch === '-') {
        heading -= delta * (0.88 + rand() * 0.24);
      } else if (ch === '[') {
        stack.push({ x, y, heading, depth, order });
        depth += 1;
      } else if (ch === ']') {
        const prev = stack.pop();
        if (prev) {
          x = prev.x;
          y = prev.y;
          heading = prev.heading;
          depth = prev.depth;
          order = prev.order;
        }
      }
    }
  }

  // Scale to fit strictly within `maxRadiusMm` and reveal continuously along `order`.
  const scale = (maxRadiusMm * (0.48 + 0.52 * Math.sqrt(clampedAge))) / maxDist;
  const frontier = (0.28 + 0.72 * clampedAge) * (maxOrder + 0.5);
  const out: BranchSegment[] = [];

  for (const seg of raw) {
    const local = Math.max(0, Math.min(1, frontier - seg.order));
    if (local <= 0.01) continue;
    const x1 = seg.x1 * scale;
    const y1 = seg.y1 * scale;
    const x2 = x1 + (seg.x2 * scale - x1) * local;
    const y2 = y1 + (seg.y2 * scale - y1) * local;
    out.push({ x1, y1, x2, y2, depth: seg.depth, growth: local, tip: seg.tip || local < 0.95 });
  }

  return out;
}

export type Primordium = {
  index: number;
  angle: number;
  radius: number;
  x: number;
  y: number;
  length: number;
  width: number;
  /** 0 = newest apical primordium, 1 = oldest outer leaf. */
  maturity: number;
};

/**
 * Vogel phyllotaxis spiral: `θ_n = n · GOLDEN_ANGLE + phase`, `r_n = c · √(n + 0.5)`.
 * Deterministic per seed, bounded inside `maxRadiusMm`, continuously emerging with `age`.
 */
export function buildPhyllotaxis(
  spec: SpecimenDef,
  seed: number,
  age: number,
  maxRadiusMm: number,
): Primordium[] {
  const cfg = spec.phyllotaxis;
  if (!cfg || age <= 0.001 || maxRadiusMm <= 0) return [];

  const clampedAge = Math.max(0, Math.min(1, age));
  const rand = mulberry32((seed >>> 0) || 1);
  const phase = rand() * Math.PI * 2;
  const activeFloat = Math.max(3, clampedAge * cfg.maxCount);
  const count = Math.min(cfg.maxCount, Math.ceil(activeFloat));

  // Reserve leaf length margin so outermost leaf tip never overflows maxRadiusMm.
  const maxLeafLen = cfg.form === 'capitulum' ? maxRadiusMm * 0.24 : maxRadiusMm * 0.42;
  const spiralSpan = Math.max(1, maxRadiusMm - maxLeafLen * 0.65);

  const items: Primordium[] = [];
  for (let n = 0; n < count; n += 1) {
    // Oldest primordia sit on the outside (higher n); newest emerge near apex (n = 0).
    const emerge = Math.max(0, Math.min(1, activeFloat - n));
    const angle = phase + n * GOLDEN_ANGLE;
    const normR = Math.sqrt((n + 0.5) / cfg.maxCount);
    const radius = spiralSpan * normR * (0.45 + 0.55 * clampedAge);
    const maturity = count > 1 ? n / (count - 1) : 1;

    const sizeScale = (0.38 + 0.62 * normR) * (0.4 + 0.6 * emerge);
    const length = maxLeafLen * sizeScale;
    const width = length * cfg.leafAspect;

    items.push({
      index: n,
      angle,
      radius,
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      length,
      width,
      maturity,
    });
  }

  return items;
}

/** Create the initial 6-cell tray state from a generation number. */
export function createInitialCells(generation = 0): CellState[] {
  return SPECIMENS.map((spec, idx) => ({
    specimenId: spec.id,
    seed: (generation + 1) * 7919 + (idx + 1) * 104729,
    age: generation === 0 ? spec.initialAge : 0.14 + (idx % 3) * 0.04,
    moisture: generation === 0 ? 0.34 : 0.62,
    waterings: 0,
    ripple: 0,
  }));
}

/**
 * Advance one cell by `dtSec` seconds under Michaelis–Menten water-limited
 * logistic growth and exponential moisture evaporation.
 */
export function stepCell(cell: CellState, spec: SpecimenDef, dtSec: number): CellState {
  if (dtSec <= 0) return cell;
  const dt = Math.min(0.25, dtSec);
  const nextMoisture = Math.max(0, cell.moisture * Math.exp(-spec.evapRate * dt));
  const hydrationFactor = cell.moisture / (0.18 + cell.moisture);
  const dAge = spec.growthRate * hydrationFactor * (1 - cell.age) * dt;
  const nextAge = Math.max(0, Math.min(1, cell.age + dAge));
  const nextRipple = cell.ripple > 0 ? (cell.ripple + dt * 1.45 >= 1 ? 0 : cell.ripple + dt * 1.45) : 0;

  return {
    ...cell,
    age: nextAge,
    moisture: nextMoisture,
    ripple: nextRipple,
  };
}
