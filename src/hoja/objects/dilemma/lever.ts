// Weighted spring-and-detent mechanical lever physics.
//
// Each lever travels along p ∈ [0, 1] (0 = armed/up, 1 = thrown/down) over a
// physical cam detent ridge at DETENT_POS = 0.56. Pulling past the ridge snaps
// the lever decisively onto the lower stop; releasing before it springs back.

export type DilemmaChoice = 'cooperate' | 'betray';

export const DETENT_POS = 0.56;

export type LeverBody = {
  /** Normalized lever travel: 0 = up (armed), 1 = down (latched). */
  p: number;
  v: number;
  /** Target rest well: 0 or 1. */
  well: 0 | 1;
  dragging: boolean;
};

export function createLeverBody(): LeverBody {
  return { p: 0, v: 0, well: 0, dragging: false };
}

/** Compute the physical cam-and-detent resistance curve when dragging a lever
 *  by raw pointer fraction `raw ∈ [0, 1]`. Creates a noticeable heavy climb
 *  approaching the detent ridge and a crisp drop once past it. */
export function detentWarp(raw: number): number {
  const x = Math.max(0, Math.min(1, raw));
  // Subtle S-curve hesitation around the cam ridge at 0.56
  return Math.max(0, Math.min(1, x - 0.055 * Math.sin(x * Math.PI * 2)));
}

/** Step a free (non-dragged) lever under a double-well spring + detent cam.
 *  Returns true while still in motion. */
export function stepLever(body: LeverBody, dtSec: number): boolean {
  if (body.dragging || dtSec <= 0) return false;
  const dt = Math.min(0.05, Math.max(0.001, dtSec));

  // If moving strongly downward across the ridge, switch target well to 1
  if (body.well === 0 && body.p > DETENT_POS && body.v >= 0) {
    body.well = 1;
  } else if (body.well === 1 && body.p < DETENT_POS - 0.12 && body.v < 0) {
    body.well = 0;
  }

  const target = body.well;
  const dist = target - body.p;

  // Detent cam force: pushes away from the ridge at DETENT_POS (bi-stable snap)
  const ridgeDelta = body.p - DETENT_POS;
  const camForce = Math.abs(ridgeDelta) < 0.22 ? Math.sign(ridgeDelta || 1) * 32 * (1 - Math.abs(ridgeDelta) / 0.22) : 0;

  // Heavy mechanical spring + crisp damping
  const stiffness = target === 1 ? 340 : 250;
  const damping = target === 1 ? 23 : 21;
  const accel = stiffness * dist + camForce - damping * body.v;

  body.v += accel * dt;
  body.p += body.v * dt;

  // Hard mechanical end-stops at 0 and 1 with slight metallic bounce
  if (body.p < 0) {
    body.p = 0;
    body.v = -body.v * 0.18;
  } else if (body.p > 1) {
    body.p = 1;
    body.v = -body.v * 0.22;
  }

  if (Math.abs(target - body.p) < 0.002 && Math.abs(body.v) < 0.015) {
    body.p = target;
    body.v = 0;
    return false;
  }
  return true;
}
