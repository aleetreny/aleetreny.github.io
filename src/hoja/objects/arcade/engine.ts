// Original orbital probe game engine ("SONDA-06") in LCD millimetres (62 × 56).
//
// A micro-probe drifts through moving gravitating masses. Newtonian gravity
// bends its path via a symplectic Velocity Verlet integrator (bounding
// mechanical energy error in static fields); steer with limited thruster fuel and
// collect orbital data samples to refuel. Thirty seconds is a strong run.

import { mulberry32 } from '../../../lib/world/rng';

export const LCD_W = 62;
export const LCD_H = 56;
/** Plummer gravitational softening length (mm) preventing singular forces. */
export const SOFTENING = 2.4;
export const THRUST_ACCEL = 42; // mm / s²

export type GravityMass = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Physical core radius (mm). */
  r: number;
  /** Gravitational parameter G·M (mm³ / s²). */
  mu: number;
};

export type SamplePod = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
};

export type Probe = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Heading angle for rendering (radians). */
  heading: number;
  /** Remaining thruster propellant in [0, 1]. */
  fuel: number;
  trail: Array<[number, number]>;
};

export type GameStatus = 'idle' | 'playing' | 'paused' | 'over';

export type GameState = {
  status: GameStatus;
  elapsed: number;
  samples: number;
  probe: Probe;
  masses: GravityMass[];
  pods: SamplePod[];
  nextId: number;
  seed: number;
  reason: '' | 'impact' | 'escaped';
};

export type SteerInput = {
  /** Normalized thrust vector components in [-1, 1]. */
  tx: number;
  ty: number;
};

/** Exact softened Newtonian gravitational acceleration at (x, y) from all masses. */
export function gravityAccel(x: number, y: number, masses: readonly GravityMass[]): { ax: number; ay: number } {
  let ax = 0;
  let ay = 0;
  const eps2 = SOFTENING * SOFTENING;
  for (let i = 0; i < masses.length; i += 1) {
    const m = masses[i];
    const dx = m.x - x;
    const dy = m.y - y;
    const r2 = dx * dx + dy * dy + eps2;
    const invR3 = m.mu / (r2 * Math.sqrt(r2));
    ax += dx * invR3;
    ay += dy * invR3;
  }
  return { ax, ay };
}

/**
 * Specific mechanical energy E = K + U = ½|v|² − Σ μ / √(|r|² + ε²)
 * of a probe in the instantaneous gravitational potential of `masses`.
 */
export function mechanicalEnergy(
  probe: Pick<Probe, 'x' | 'y' | 'vx' | 'vy'>,
  masses: readonly GravityMass[],
): number {
  const kinetic = 0.5 * (probe.vx * probe.vx + probe.vy * probe.vy);
  const eps2 = SOFTENING * SOFTENING;
  let potential = 0;
  for (let i = 0; i < masses.length; i += 1) {
    const m = masses[i];
    const dx = m.x - probe.x;
    const dy = m.y - probe.y;
    potential -= m.mu / Math.sqrt(dx * dx + dy * dy + eps2);
  }
  return kinetic + potential;
}

/**
 * Single symplectic Velocity Verlet step for a body moving under softened
 * Newtonian gravity plus external thrust `(thrustAx, thrustAy)`.
 */
export function verletStep(
  body: { x: number; y: number; vx: number; vy: number },
  masses: readonly GravityMass[],
  thrustAx: number,
  thrustAy: number,
  dt: number,
  nextMasses: readonly GravityMass[] = masses,
): { x: number; y: number; vx: number; vy: number } {
  if (dt <= 0) return { ...body };
  const g0 = gravityAccel(body.x, body.y, masses);
  const ax0 = g0.ax + thrustAx;
  const ay0 = g0.ay + thrustAy;

  const nx = body.x + body.vx * dt + 0.5 * ax0 * dt * dt;
  const ny = body.y + body.vy * dt + 0.5 * ay0 * dt * dt;

  const g1 = gravityAccel(nx, ny, nextMasses);
  const ax1 = g1.ax + thrustAx;
  const ay1 = g1.ay + thrustAy;

  const nvx = body.vx + 0.5 * (ax0 + ax1) * dt;
  const nvy = body.vy + 0.5 * (ay0 + ay1) * dt;
  return { x: nx, y: ny, vx: nvx, vy: nvy };
}

/** Predict ballistic zero-thrust trajectory arc ahead of the probe. */
export function predictArc(
  probe: Pick<Probe, 'x' | 'y' | 'vx' | 'vy'>,
  masses: readonly GravityMass[],
  steps = 16,
  dt = 0.045,
): Array<[number, number]> {
  let cur = { x: probe.x, y: probe.y, vx: probe.vx, vy: probe.vy };
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < steps; i += 1) {
    cur = verletStep(cur, masses, 0, 0, dt);
    if (cur.x < 0 || cur.x > LCD_W || cur.y < 0 || cur.y > LCD_H) break;
    pts.push([cur.x, cur.y]);
  }
  return pts;
}

function spawnMass(id: number, rand: () => number, elapsed: number, fromBottom: boolean): GravityMass {
  const r = 3.2 + rand() * 2.4;
  // Slightly heavier & faster masses as elapsed approaches 30s.
  const tier = 1 + Math.min(0.85, elapsed / 45);
  const mu = (360 + r * r * 32) * tier;
  const x = 9 + rand() * (LCD_W - 18);
  const y = fromBottom ? LCD_H + r + 5 + rand() * 8 : 20 + rand() * (LCD_H - 28);
  const vx = (rand() - 0.5) * 4.2 * tier;
  const vy = -(3.4 + rand() * 3.0) * tier;
  return { id, x, y, vx, vy, r, mu };
}

function spawnPod(id: number, rand: () => number, masses: readonly GravityMass[], fromBottom: boolean): SamplePod {
  for (let tries = 0; tries < 10; tries += 1) {
    const x = 8 + rand() * (LCD_W - 16);
    const y = fromBottom ? LCD_H + 3 + rand() * 5 : 14 + rand() * (LCD_H - 24);
    const clear = masses.every((m) => Math.hypot(m.x - x, m.y - y) > m.r + 5.5);
    if (clear) {
      return {
        id,
        x,
        y,
        vx: (rand() - 0.5) * 3.2,
        vy: -(4.0 + rand() * 2.5),
        phase: rand() * Math.PI * 2,
      };
    }
  }
  return { id, x: LCD_W * 0.5, y: LCD_H + 4, vx: 0, vy: -4.8, phase: 0 };
}

/** Build the clean standby / initial game state. */
export function createGameState(seed = 2026, status: GameStatus = 'idle'): GameState {
  const rand = mulberry32((seed >>> 0) || 1);
  const masses: GravityMass[] = [
    { id: 1, x: 18, y: 31, vx: 1.4, vy: -3.6, r: 4.4, mu: 820 },
    { id: 2, x: 46, y: 42, vx: -1.6, vy: -4.2, r: 3.8, mu: 640 },
    { id: 3, x: 32, y: 60, vx: 0.9, vy: -3.9, r: 4.8, mu: 940 },
  ];
  const pods: SamplePod[] = [
    { id: 4, x: 43, y: 21, vx: -0.9, vy: -3.4, phase: 0.4 },
    { id: 5, x: 19, y: 48, vx: 1.1, vy: -4.0, phase: 2.1 },
  ];
  // Advance rand slightly so future spawns vary with seed.
  rand();
  return {
    status,
    elapsed: 0,
    samples: 0,
    probe: {
      x: 31,
      y: 13,
      vx: 6.2,
      vy: 1.5,
      heading: Math.atan2(1.5, 6.2),
      fuel: 1,
      trail: [
        [24, 12.2],
        [26.5, 12.4],
        [28.8, 12.7],
        [31, 13],
      ],
    },
    masses,
    pods,
    nextId: 6,
    seed: ((seed * 1664525 + 1013904223) >>> 0) || 1,
    reason: '',
  };
}

/** Apply a crisp retro-brake impulse (reduces speed, consumes small fuel). */
export function applyRetroBrake(state: GameState): GameState {
  if (state.status !== 'playing' || state.probe.fuel < 0.05) return state;
  return {
    ...state,
    probe: {
      ...state.probe,
      vx: state.probe.vx * 0.68,
      vy: state.probe.vy * 0.68,
      fuel: Math.max(0, state.probe.fuel - 0.08),
    },
  };
}

/** Advance the game simulation by `dt` seconds. Pure & deterministic. */
export function stepGame(state: GameState, input: SteerInput, dt: number): GameState {
  if (state.status !== 'playing' || dt <= 0) return state;
  const h = Math.min(0.032, dt);
  const rand = mulberry32(state.seed);
  const nextSeed = (state.seed + 0x9e3779b9) >>> 0;

  // Clamp thrust unit vector.
  const mag = Math.hypot(input.tx, input.ty);
  const ux = mag > 1 ? input.tx / mag : input.tx;
  const uy = mag > 1 ? input.ty / mag : input.ty;
  const thrustMag = Math.min(1, mag);

  const canThrust = state.probe.fuel > 0 && thrustMag > 0.02;
  const thrustAx = canThrust ? ux * THRUST_ACCEL : 0;
  const thrustAy = canThrust ? uy * THRUST_ACCEL : 0;

  // Gentle downward cosmic drift keeps the probe falling unless countered or slingshot.
  const driftAy = 3.2;

  // Drift masses upward through the falling corridor and recycle off-screen ones.
  let nextId = state.nextId;
  const elapsed = state.elapsed + h;
  const targetMasses = elapsed > 22 ? 5 : elapsed > 10 ? 4 : 3;

  const advancedMasses = state.masses.map((m) => {
    let mx = m.x + m.vx * h;
    const my = m.y + m.vy * h;
    let mvx = m.vx;
    if (mx < m.r + 3) { mx = m.r + 3; mvx = Math.abs(mvx); }
    if (mx > LCD_W - m.r - 3) { mx = LCD_W - m.r - 3; mvx = -Math.abs(mvx); }
    return { ...m, x: mx, y: my, vx: mvx };
  });

  // Sample the moving potential at both ends of the Verlet step.
  const moved = verletStep(state.probe, state.masses, thrustAx, thrustAy + driftAy, h, advancedMasses);

  // Soft magnetic guide rails on left/right chamber edges; top/bottom are open telemetry horizons.
  let px = moved.x;
  const py = moved.y;
  let vx = moved.vx;
  let vy = moved.vy;

  if (px < 2.2) { px = 2.2; vx = Math.abs(vx) * 0.78; }
  if (px > LCD_W - 2.2) { px = LCD_W - 2.2; vx = -Math.abs(vx) * 0.78; }

  // Speed cap for playability on a 62 mm LCD.
  const speed = Math.hypot(vx, vy);
  if (speed > 46) {
    vx = (vx / speed) * 46;
    vy = (vy / speed) * 46;
  }

  // Fuel consumption: thrust burns propellant; idle avionics draws a gentle baseline.
  const fuelBurn = (canThrust ? 0.145 * thrustMag : 0) + 0.022;
  let fuel = Math.max(0, state.probe.fuel - fuelBurn * h);

  const masses = advancedMasses.filter((m) => m.y > -m.r - 8);
  while (masses.length < targetMasses) {
    masses.push(spawnMass(nextId++, rand, elapsed, true));
  }

  // Drift sample pods & check collection.
  let samples = state.samples;
  const pods: SamplePod[] = [];
  for (const pod of state.pods) {
    let sx = pod.x + pod.vx * h;
    const sy = pod.y + pod.vy * h;
    let svx = pod.vx;
    if (sx < 4) { sx = 4; svx = Math.abs(svx); }
    if (sx > LCD_W - 4) { sx = LCD_W - 4; svx = -Math.abs(svx); }

    if (Math.hypot(sx - px, sy - py) < 4.4) {
      samples += 1;
      fuel = Math.min(1, fuel + 0.28);
      continue;
    }
    if (sy > -5) {
      pods.push({ ...pod, x: sx, y: sy, vx: svx, phase: pod.phase + h * 3.1 });
    }
  }
  while (pods.length < 2) {
    pods.push(spawnPod(nextId++, rand, masses, true));
  }

  // Check impact with a mass core or escape past top/bottom horizon.
  let status: GameStatus = 'playing';
  let reason: GameState['reason'] = '';
  for (const m of masses) {
    if (Math.hypot(m.x - px, m.y - py) < m.r + 1.05) {
      status = 'over';
      reason = 'impact';
      break;
    }
  }
  if (status === 'playing' && (py < -1.5 || py > LCD_H + 1.5)) {
    status = 'over';
    reason = 'escaped';
  }

  const heading = speed > 0.6 ? Math.atan2(vy, vx) : state.probe.heading;
  const trail = [...state.probe.trail, [px, py] as [number, number]].slice(-28);

  return {
    status,
    elapsed,
    samples,
    probe: { x: px, y: py, vx, vy, heading, fuel, trail },
    masses,
    pods,
    nextId,
    seed: nextSeed,
    reason,
  };
}
