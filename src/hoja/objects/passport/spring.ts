// Damped spring integrator and Lambert leaf shading for passport page turns.
// Private to the passport object; uses LIGHT and SPRING from hoja tokens.

import { LIGHT } from '../../tokens';

export type SpringParams = {
  readonly stiffness: number;
  readonly damping: number;
  readonly mass: number;
};

export type SpringState = {
  value: number;
  velocity: number;
};

const MAX_DT = 0.05;
const SUBSTEP = 1 / 240;

/** Advance a 1D damped harmonic oscillator toward `target`. Interruptible at
 *  any point by changing `target` while preserving `value` and `velocity`. */
export function stepSpring(
  state: SpringState,
  target: number,
  params: SpringParams,
  dtSec: number,
  epsilon = 0.0008,
): { value: number; velocity: number; settled: boolean } {
  let x = state.value;
  let v = state.velocity;
  let remaining = Math.min(MAX_DT, Math.max(0, dtSec));

  while (remaining > 0) {
    const h = Math.min(SUBSTEP, remaining);
    const force = -params.stiffness * (x - target) - params.damping * v;
    const acc = force / params.mass;
    v += acc * h;
    x += v * h;
    remaining -= h;
  }

  if (Math.abs(x - target) < epsilon && Math.abs(v) < epsilon * 12) {
    return { value: target, velocity: 0, settled: true };
  }
  return { value: x, velocity: v, settled: false };
}

const LIGHT_LEN = Math.hypot(LIGHT.x, LIGHT.y, LIGHT.z) || 1;
const LX = LIGHT.x / LIGHT_LEN;
const LZ = LIGHT.z / LIGHT_LEN;

export type LeafLighting = {
  /** Navy shading overlay alpha (0..0.34) for the front (right-hand) face. */
  frontShade: number;
  /** Navy shading overlay alpha (0..0.34) for the back (left-hand) face. */
  backShade: number;
  /** Specular paper sheen (0..0.14) when facing the top-left lamp. */
  sheen: number;
  /** Opacity of the cast shadow on the resting page underneath. */
  castAlpha: number;
  /** Which side receives the turning leaf's shadow. */
  shadowSide: 'left' | 'right';
};

/** Compute Lambert shading for a leaf hinged along the vertical spine, where
 *  `progress` = 0 lies flat on the right and `progress` = 1 lies flat on the left. */
export function lambertLeafLighting(progress: number): LeafLighting {
  const p = Math.min(1, Math.max(0, progress));
  const theta = p * Math.PI;
  // Front normal starts at (0, 0, +1), rotates toward (+1, 0, 0) at theta=pi/2.
  const frontDot = Math.sin(theta) * LX + Math.cos(theta) * LZ;
  // Back normal is opposite to front normal; visible when theta > pi/2.
  const backDot = -Math.sin(theta) * LX - Math.cos(theta) * LZ;
  const flat = LZ;

  const frontShade = Math.max(0, Math.min(0.32, (flat - frontDot) * 0.44));
  const backShade = Math.max(0, Math.min(0.32, (flat - backDot) * 0.44));
  const activeDot = p < 0.5 ? frontDot : backDot;
  const sheen = Math.max(0, Math.min(0.14, (activeDot - flat) * 0.45));

  const lift = Math.sin(theta);
  return {
    frontShade,
    backShade,
    sheen,
    castAlpha: lift * 0.24,
    shadowSide: p < 0.5 ? 'right' : 'left',
  };
}
