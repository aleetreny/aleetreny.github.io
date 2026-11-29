// Pure instant-camera optics & print geometry:
// - projects TableSnapshot vector quads & object footprints into the 79 × 79 mm print aperture;
// - synthesizes a tasteful architectural fallback scene from `snapshot.view` when empty (lab stub);
// - models the 8-second chemical development curve from deep navy to duotone line image;
// - drives damped-spring ejection and stacking beside the camera (up to 5 prints).

import { clamp, remap } from '../../../lib/world/rng';
import type { Light, Rect, TableSnapshot, Vec2 } from '../../table/types';

export const CAM_W = 108;
export const CAM_H = 118;
/** Authentic integral instant film frame: 88 × 107 mm with a 79 × 79 mm square image. */
export const PRINT_W = 88;
export const PRINT_H = 107;
export const IMAGE_SIZE = 79;
export const IMAGE_INSET = (PRINT_W - IMAGE_SIZE) / 2; // 4.5 mm top/left/right border
export const MAX_PRINTS = 5;
export const DEVELOP_MS = 8000;

export type ProjectedFace = {
  id: string;
  points: string;
  cx: number;
  cy: number;
  w: number;
  h: number;
  title: string;
  shade: number;
};

export type ProjectedObject = {
  kind: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
};

export type ProjectedScene = {
  isFallback: boolean;
  light: Light;
  scaleLabel: string;
  faces: ProjectedFace[];
  objects: ProjectedObject[];
  /** Outer view bounding frame in print image mm (0..79). */
  sheetBox: Rect;
};

function makeProjector(view: Rect, targetSize = IMAGE_SIZE, pad = 4.5) {
  const safeW = Math.max(1, view.w);
  const safeH = Math.max(1, view.h);
  const inner = targetSize - pad * 2;
  const k = Math.min(inner / safeW, inner / safeH);
  const drawnW = safeW * k;
  const drawnH = safeH * k;
  const ox = (targetSize - drawnW) / 2 - view.x * k;
  const oy = (targetSize - drawnH) / 2 - view.y * k;
  return {
    k,
    mapPoint: (p: Vec2): Vec2 => ({ x: ox + p.x * k, y: oy + p.y * k }),
    mapRect: (r: Rect): Rect => ({ x: ox + r.x * k, y: oy + r.y * k, w: r.w * k, h: r.h * k }),
  };
}

const FALLBACK_FACE_IDS = [
  'A1', 'B1', 'C1', 'D1',
  'A2', 'B2', 'C2', 'D2',
  'A3', 'B3', 'C3', 'D3',
  'A4', 'B4', 'C4', 'D4',
] as const;

/** Build an architectural fallback composition of the 4×4 A0 sheet and knolled
 *  table perimeter directly from `snapshot.view` when the stub table is empty. */
function buildFallbackScene(view: Rect, light: Light, shotIndex: number): ProjectedScene {
  // Vary crop slightly across shots (full A0 sheet, upper-left fold, lower-right grid, etc.)
  const crops: Array<{ rx: number; ry: number; rw: number; rh: number; label: string }> = [
    { rx: -0.14, ry: -0.06, rw: 1.28, rh: 1.12, label: 'A0 · 1:16' },
    { rx: -0.06, ry: -0.05, rw: 0.62, rh: 0.58, label: 'A2 · 1:8' },
    { rx: 0.44, ry: -0.05, rw: 0.62, rh: 0.58, label: 'C1–D2 · 1:8' },
    { rx: -0.08, ry: 0.44, rw: 0.68, rh: 0.62, label: 'A3–B4 · 1:9' },
    { rx: -0.18, ry: -0.1, rw: 1.36, rh: 1.2, label: 'MESA · 1:18' },
  ];
  const crop = crops[Math.abs(shotIndex) % crops.length];
  const framedView: Rect = {
    x: view.x + view.w * crop.rx,
    y: view.y + view.h * crop.ry,
    w: view.w * crop.rw,
    h: view.h * crop.rh,
  };
  const proj = makeProjector(framedView, IMAGE_SIZE, 3.5);
  const cols = 4;
  const rows = 4;
  const fw = view.w / cols;
  const fh = view.h / rows;

  const faces: ProjectedFace[] = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const x0 = view.x + c * fw;
      const y0 = view.y + r * fh;
      const quad: [Vec2, Vec2, Vec2, Vec2] = [
        { x: x0, y: y0 },
        { x: x0 + fw, y: y0 },
        { x: x0 + fw, y: y0 + fh },
        { x: x0, y: y0 + fh },
      ];
      const mapped = quad.map(proj.mapPoint);
      const id = FALLBACK_FACE_IDS[r * cols + c];
      // Alternating subtle fold valley/mountain Lambert shade
      const shade = ((c + r) % 2 === 0 ? 0.96 : 0.87) - r * 0.02;
      const xs = mapped.map((p) => p.x);
      const ys = mapped.map((p) => p.y);
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      const minY = Math.min(...ys);
      const maxY = Math.max(...ys);
      faces.push({
        id,
        points: mapped.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' '),
        cx: (minX + maxX) / 2,
        cy: (minY + maxY) / 2,
        w: maxX - minX,
        h: maxY - minY,
        title: id,
        shade,
      });
    }
  }

  // Subtle knolled T1 objects lying along the left & right table margins
  const rawObjects: Array<{ kind: string; label: string; rect: Rect }> = [
    { kind: 'passport', label: 'TD3', rect: { x: view.x - 108, y: view.y + 40, w: 88, h: 125 } },
    { kind: 'book', label: 'BK', rect: { x: view.x - 122, y: view.y + 195, w: 102, h: 148 } },
    { kind: 'notepad', label: 'A7', rect: { x: view.x - 94, y: view.y + 375, w: 74, h: 105 } },
    { kind: 'scholarship', label: 'C6', rect: { x: view.x + view.w + 22, y: view.y + 50, w: 162, h: 114 } },
    { kind: 'camera', label: 'CAM', rect: { x: view.x + view.w + 22, y: view.y + 198, w: 108, h: 118 } },
  ];
  const objects: ProjectedObject[] = rawObjects.map((o) => {
    const r = proj.mapRect(o.rect);
    return { kind: o.kind, label: o.label, ...r };
  });

  return {
    isFallback: true,
    light,
    scaleLabel: crop.label,
    faces,
    objects,
    sheetBox: proj.mapRect(view),
  };
}

/** Project any TableSnapshot into the 79 × 79 mm instant print image space. */
export function projectSnapshotToPrint(snapshot: TableSnapshot, shotIndex = 0): ProjectedScene {
  const hasRealContent = snapshot.faces.length > 0 || snapshot.objects.length > 0;
  if (!hasRealContent) {
    return buildFallbackScene(snapshot.view, snapshot.light, shotIndex);
  }

  const proj = makeProjector(snapshot.view, IMAGE_SIZE, 3.5);
  const faces: ProjectedFace[] = snapshot.faces.map((face) => {
    const mapped = face.quad.map(proj.mapPoint);
    const xs = mapped.map((p) => p.x);
    const ys = mapped.map((p) => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    return {
      id: face.id,
      points: mapped.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' '),
      cx: (minX + maxX) / 2,
      cy: (minY + maxY) / 2,
      w: maxX - minX,
      h: maxY - minY,
      title: face.title,
      shade: clamp(face.shade, 0, 1),
    };
  });

  const objects: ProjectedObject[] = snapshot.objects.map((obj) => {
    const r = proj.mapRect(obj.rect);
    return { kind: obj.kind, label: obj.label, ...r };
  });

  const invScale = Math.max(1, Math.round(1 / Math.max(0.01, proj.k)));
  return {
    isFallback: false,
    light: snapshot.light,
    scaleLabel: `1:${invScale}`,
    faces,
    objects,
    sheetBox: proj.mapRect(snapshot.view),
  };
}

export type DevelopmentVisuals = {
  /** 0..1 overall chemical progress (0 = fresh dark navy, 1 = fully developed). */
  progress: number;
  /** Opacity of the deep navy undeveloped emulsion layer. */
  navyVeilOpacity: number;
  /** Opacity of the intermediate ultramarine chemical wash. */
  blueWashOpacity: number;
  /** Opacity of the emerging vector line photograph underneath. */
  imageOpacity: number;
};

/** Chemical development response over 8 seconds: deep navy -> blue ghost -> crisp duotone line print. */
export function developmentStages(elapsedMs: number, durationMs = DEVELOP_MS): DevelopmentVisuals {
  const p = clamp(elapsedMs / Math.max(1, durationMs), 0, 1);
  // Deep navy emulsion clears smoothly over the first 68% of the 8s cycle.
  const navyVeilOpacity = Math.pow(1 - clamp(p / 0.72, 0, 1), 1.45);
  // Intermediate ultramarine chemical haze peaks around 38% and fades cleanly to 0 by 100%.
  const blueWashOpacity = Math.sin(clamp(p, 0, 1) * Math.PI) * 0.58 * (1 - p * 0.35);
  // Crisp line picture rises gently from a 0.08 ghost at start to 1.0 by 92%.
  const imageOpacity = 0.08 + 0.92 * remap(p, 0.08, 0.92, 0, 1);

  return {
    progress: p,
    navyVeilOpacity: Math.round(navyVeilOpacity * 1000) / 1000,
    blueWashOpacity: Math.round(blueWashOpacity * 1000) / 1000,
    imageOpacity: Math.round(imageOpacity * 1000) / 1000,
  };
}

/** Ejection + stack placement geometry (in camera-local mm).
 *  Prints emerge from the 88 mm bottom slot (x = 10, y = 112), then slide smoothly
 *  into a neat fanned stack beside the right side of the camera (up to 5 prints). */
export function printStackTransform(
  ejectP: number,
  stackSlot: number,
): { x: number; y: number; rotDeg: number; liftMm: number } {
  const p = clamp(ejectP, 0, 1.06);
  // Slot exit position directly below the 88 mm bottom film slot
  const slotX = (CAM_W - PRINT_W) / 2; // 10 mm
  const slotStartY = CAM_H - PRINT_H + 8; // tucked inside camera body
  const slotOutY = CAM_H + 5;

  // Resting stack beside the camera (x = 118 mm rightward, slightly fanned so stacked prints peek clearly)
  const restAngles = [-2.4, 1.8, -1.2, 2.5, -0.6];
  const restX = CAM_W + 10 + stackSlot * 9;
  const restY = 3 + stackSlot * 5.2;
  const restRot = restAngles[stackSlot % restAngles.length];

  if (p < 0.42) {
    // Phase 1: straight motorized ejection out of the front/bottom rollers
    const k = remap(p, 0, 0.42, 0, 1);
    return {
      x: slotX,
      y: slotStartY + (slotOutY - slotStartY) * k,
      rotDeg: 0,
      liftMm: 0.6 + k * 1.4,
    };
  }

  // Phase 2: gentle glide from the rollers onto the beside-camera stack
  const k = remap(p, 0.42, 1, 0, 1);
  const arcLift = Math.sin(clamp(k, 0, 1) * Math.PI) * 7;
  return {
    x: slotX + (restX - slotX) * k,
    y: slotOutY + (restY - slotOutY) * k - Math.sin(clamp(k, 0, 1) * Math.PI) * 14,
    rotDeg: restRot * k,
    liftMm: 1.5 + stackSlot * 0.7 + arcLift,
  };
}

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
