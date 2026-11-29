// Reads the real scholarship cards (`kareema-scholarship`, `telefonica-scholarship`)
// directly from fixtures/site-settings.json (never invented facts), plus pure
// envelope/tri-fold spring kinematics and wax-puddle geometry.

import siteSettingsFixture from '../../../../fixtures/site-settings.json';
import { clamp, remap } from '../../../lib/world/rng';
import { LIGHT } from '../../tokens';

export const ENV_W = 162;
export const ENV_H = 114;
/** Tri-folded letter sheet (148 × 180 mm = 3 equal 60 mm panels, fits neatly in C6). */
export const SHEET_W = 148;
export const PANEL_H = 60;
export const SHEET_H = PANEL_H * 3; // 180 mm

export type ScholarshipRecord = {
  id: 'kareema-scholarship' | 'telefonica-scholarship';
  glyph: string;
  title: unknown;
  label: unknown;
  blurb: unknown;
  barCaption?: unknown;
  note?: unknown;
};

const TARGET_IDS: readonly ScholarshipRecord['id'][] = [
  'kareema-scholarship',
  'telefonica-scholarship',
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Extract the two scholarship letters verbatim from the board cards fixture. */
export function parseScholarshipCards(settingsRows: unknown): ScholarshipRecord[] {
  if (!Array.isArray(settingsRows)) return [];
  const boardRow = settingsRows.find((row) => isRecord(row) && row.key === 'board');
  const boardVal = isRecord(boardRow) && isRecord(boardRow.value) ? boardRow.value : null;
  const cards = boardVal && Array.isArray(boardVal.cards) ? boardVal.cards : [];

  const found: ScholarshipRecord[] = [];
  for (const id of TARGET_IDS) {
    const match = cards.find((c) => isRecord(c) && c.id === id);
    if (!match || !isRecord(match)) continue;
    found.push({
      id,
      glyph: typeof match.glyph === 'string' ? match.glyph : id === 'kareema-scholarship' ? 'K' : 'FT',
      title: match.title,
      label: match.label,
      blurb: match.blurb,
      barCaption: match.barCaption,
      note: match.note,
    });
  }
  return found;
}

export const SCHOLARSHIP_CARDS: readonly ScholarshipRecord[] = parseScholarshipCards(siteSettingsFixture);

export type EnvelopeKinematics = {
  /** Triangular top flap opening angle (0 = sealed closed, 130° = swung open). */
  flapDeg: number;
  /** 0..1 slide progress of the tri-folded sheet emerging out of the envelope pocket. */
  slide: number;
  /** Fold angle (deg) of the top panel relative to the center panel (180 = folded shut, 0 = flat). */
  topPanelDeg: number;
  /** Fold angle (deg) of the bottom panel relative to the center panel (-180 = folded shut, 0 = flat). */
  bottomPanelDeg: number;
  /** Vertical offset (mm) of the sheet's center panel inside envelope space. */
  sheetCenterTopMm: number;
  /** Lambert shading alpha on the open flap inner face. */
  flapShade: number;
  /** Lambert shading alpha on top & bottom unfolding panels. */
  topShade: number;
  bottomShade: number;
};

const LIGHT_LEN = Math.hypot(LIGHT.x, LIGHT.y, LIGHT.z) || 1;
const LY = LIGHT.y / LIGHT_LEN;
const LZ = LIGHT.z / LIGHT_LEN;

/** Map a single continuous opening spring value `p` (0..1) into physically
 *  sequenced envelope flap swing, sheet slide-out, and tri-fold unfolding. */
export function envelopeKinematics(rawP: number): EnvelopeKinematics {
  const p = clamp(rawP, 0, 1);
  const flap = remap(p, 0, 0.36, 0, 1);
  const slide = remap(p, 0.24, 0.64, 0, 1);
  const unfoldTop = remap(p, 0.52, 0.96, 0, 1);
  const unfoldBottom = remap(p, 0.58, 1.0, 0, 1);

  const flapDeg = flap * 112;
  const topPanelDeg = (1 - unfoldTop) * -178;
  const bottomPanelDeg = (1 - unfoldBottom) * 178;

  // Inside envelope pocket the middle panel rests at y = 26 mm; when slid out
  // and unfolded, the top panel sits at y = 10 mm, so center panel is at y = 70 mm.
  const sheetCenterTopMm = 26 + slide * 44;

  // Lambert shading along Y-tilt for horizontal crease panels
  const flapRad = (flapDeg * Math.PI) / 180;
  const flapDot = -Math.sin(flapRad) * LY + Math.cos(flapRad) * LZ;
  const flapShade = clamp((LZ - flapDot) * 0.35, 0, 0.26);

  const topRad = (Math.abs(topPanelDeg) * Math.PI) / 180;
  const topDot = Math.sin(topRad) * LY + Math.cos(topRad) * LZ;
  const topShade = clamp((LZ - topDot) * 0.38, 0, 0.28);

  const botRad = (Math.abs(bottomPanelDeg) * Math.PI) / 180;
  const botDot = -Math.sin(botRad) * LY + Math.cos(botRad) * LZ;
  const bottomShade = clamp((LZ - botDot) * 0.38, 0, 0.28);

  return {
    flapDeg,
    slide,
    topPanelDeg,
    bottomPanelDeg,
    sheetCenterTopMm,
    flapShade,
    topShade,
    bottomShade,
  };
}

/** Organic hand-poured wax seal outer silhouette centered at (0, 0) with mean radius `r`. */
export function buildWaxPuddlePath(r = 11.4, lobes = 11, points = 72): string {
  const pts: string[] = [];
  for (let i = 0; i < points; i += 1) {
    const a = (i / points) * Math.PI * 2;
    const ripple =
      1
      + 0.068 * Math.sin(a * 3 + 0.7)
      + 0.042 * Math.cos(a * 5 - 1.2)
      + 0.022 * Math.sin(a * lobes + 0.3);
    const x = Math.cos(a) * r * ripple;
    const y = Math.sin(a) * r * ripple;
    pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`);
  }
  return `${pts.join(' ')} Z`;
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
  epsilon = 0.0008,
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
