// The one light (tokens.ts LIGHT: top-left, above) casts every shadow on the
// table down and to the right. Use these and only these, so thirty-three
// objects look lit by the same lamp. Values are world px (1 mm = MM px).

import { MM } from '../../tokens';

const navy = (alpha: number) => `rgba(23, 41, 89, ${alpha})`;

/** A thin thing lying flat: a card, a sheet, a passport. */
export const TABLE_SHADOW = `${0.5 * MM}px ${0.7 * MM}px ${0.6 * MM}px ${navy(0.16)}, ${1.6 * MM}px ${2.2 * MM}px ${3.2 * MM}px ${navy(0.1)}`;

/** Something with height: a die, an hourglass, a lamp. Use as CSS filter for
 *  irregular silhouettes, or BODY_BOX_SHADOW for circular/rectangular bodies
 *  to avoid an offscreen GPU filter pass. */
export const BODY_SHADOW_FILTER = `drop-shadow(${1.4 * MM}px ${1.9 * MM}px ${1.4 * MM}px ${navy(0.2)})`;
export const BODY_BOX_SHADOW = `${1.4 * MM}px ${1.9 * MM}px ${2.8 * MM}px ${navy(0.2)}`;

/** Height in mm → shadow offset in mm along the light direction, for objects
 *  that cast their own (e.g. something lifted off the table). */
export function shadowOffset(heightMm: number): { dx: number; dy: number; blur: number } {
  // LIGHT ≈ (-0.42, -0.52, 0.74): offset = h · (−Lx/Lz, −Ly/Lz)
  return { dx: heightMm * 0.568, dy: heightMm * 0.703, blur: 0.6 + heightMm * 0.35 };
}
