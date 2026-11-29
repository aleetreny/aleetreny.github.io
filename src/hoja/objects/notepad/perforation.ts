// Pure perforation geometry, serrated tear contour, spring motion, and spike
// landing physics for the A7 notepad.

import { clamp, hashString, mulberry32 } from '../../../lib/world/rng';

export const PAD_W = 74;
export const PAD_H = 105;
/** Top glued header & binding tape height above the micro-perforation line. */
export const PERF_Y = 11;
export const SHEET_H = PAD_H - PERF_Y; // 94 mm detachable sheet height
export const SPIKE_CX = 114;
export const SPIKE_CY = 58;
export const SPIKE_R = 18;
export const TEAR_COMMIT_THRESHOLD = 0.48;
export const MAX_SPIKED_SHEETS = 8;

export type SpringParams = {
  readonly stiffness: number;
  readonly damping: number;
  readonly mass: number;
};

export type SpringState = { value: number; velocity: number };

const MAX_DT = 0.05;
const SUBSTEP = 1 / 240;

export function stepSpring(
  state: SpringState,
  target: number,
  params: SpringParams,
  dtSec: number,
  epsilon = 0.001,
): { value: number; velocity: number; settled: boolean } {
  let x = state.value;
  let v = state.velocity;
  let remaining = Math.min(MAX_DT, Math.max(0, dtSec));
  while (remaining > 0) {
    const h = Math.min(SUBSTEP, remaining);
    const acc = (-params.stiffness * (x - target) - params.damping * v) / params.mass;
    v += acc * h;
    x += v * h;
    remaining -= h;
  }
  if (Math.abs(x - target) < epsilon && Math.abs(v) < epsilon * 12) {
    return { value: target, velocity: 0, settled: true };
  }
  return { value: x, velocity: v, settled: false };
}

/** Perforation holes along y = PERF_Y across the 74 mm A7 pad width. */
export function perforationPunches(width = PAD_W, pitch = 2.0): Array<{ x: number; w: number }> {
  const punches: Array<{ x: number; w: number }> = [];
  const margin = 1.6;
  for (let x = margin; x <= width - margin - 0.8; x += pitch) {
    punches.push({ x: Math.round(x * 100) / 100, w: 0.95 });
  }
  return punches;
}

/** Generate a realistic jagged paper-fibre top edge where the sheet separates
 *  along the perforation, plus straight side and bottom edges (in sheet mm,
 *  y = 0 at the perforation line, y = SHEET_H at the bottom). */
export function buildTornSheetOutline(seed: number, width = PAD_W, height = SHEET_H, tearProgress = 1): string {
  const rng = mulberry32(seed);
  const p = clamp(tearProgress, 0, 1);
  const tornUntilX = p * width;
  const step = 2.0;
  const pts: string[] = ['M0,0'];

  for (let x = step * 0.5; x < width; x += step) {
    const active = x <= tornUntilX;
    const toothDepth = active ? 0.55 + rng() * 0.45 : 0;
    const peakLift = active ? (rng() - 0.5) * 0.25 : 0;
    const midX = Math.min(width, x + step * 0.5);
    pts.push(`L${x.toFixed(2)},${toothDepth.toFixed(2)}`);
    pts.push(`L${midX.toFixed(2)},${peakLift.toFixed(2)}`);
  }

  pts.push(`L${width.toFixed(2)},0`);
  pts.push(`L${width.toFixed(2)},${height.toFixed(2)}`);
  pts.push(`L0,${height.toFixed(2)} Z`);
  return pts.join(' ');
}

/** Deterministic resting pose of an impaled sheet on the spike, scaled down
 *  slightly in paper curl / offset so every sheet in the stack remains legible
 *  and pinned accurately through its puncture point onto (SPIKE_CX, SPIKE_CY). */
export type SpikedPose = {
  /** Top-left position of the sheet on the table (in mm, before rotation around puncture). */
  rotDeg: number;
  /** Puncture coordinates in sheet-local mm (0..PAD_W, 0..SHEET_H). */
  punctureX: number;
  punctureY: number;
  /** Height offset on the steel spindle (mm) for shadow depth. */
  stackHeightMm: number;
};

export function spikedSheetPose(sheetId: string, stackIndex: number): SpikedPose {
  const rng = mulberry32(hashString(sheetId));
  const rotDeg = Math.round(((rng() - 0.5) * 26 + ((stackIndex % 2 === 0 ? 1 : -1) * 4)) * 10) / 10;
  const punctureX = Math.round((PAD_W * 0.5 + (rng() - 0.5) * 8) * 100) / 100;
  const punctureY = Math.round((SHEET_H * 0.34 + (rng() - 0.5) * 8) * 100) / 100;
  return {
    rotDeg,
    punctureX,
    punctureY,
    stackHeightMm: 1.5 + stackIndex * 0.9,
  };
}

/** Interpolate the flying torn sheet from the pad (t = 0) onto the spike
 *  puncture pose (t = 1) with a gentle parabolic lift arc. */
export function sheetFlightTransform(
  tRaw: number,
  pose: SpikedPose,
): { x: number; y: number; rotDeg: number; liftMm: number; scale: number } {
  const t = clamp(tRaw, 0, 1.08);
  const startX = 0;
  const startY = PERF_Y;
  // Scale slightly to 0.72 on the spike? No — keep 1:1 true A7 paper size (scale = 1)!
  // Remember L1 & L2: paper never scales! It keeps its real 74 × 94 mm size on the spike.
  const endX = SPIKE_CX - pose.punctureX;
  const endY = SPIKE_CY - pose.punctureY;

  const arcY = -Math.sin(clamp(t, 0, 1) * Math.PI) * 18;
  const liftMm = Math.sin(clamp(t, 0, 1) * Math.PI) * 14 + pose.stackHeightMm * clamp(t, 0, 1);

  return {
    x: startX + (endX - startX) * t,
    y: startY + (endY - startY) * t + arcY,
    rotDeg: pose.rotDeg * t - Math.sin(clamp(t, 0, 1) * Math.PI) * 11,
    liftMm,
    scale: 1,
  };
}
