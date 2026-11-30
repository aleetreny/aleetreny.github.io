// Two objects keep each page company, one either side, chosen for the page
// and matched in size so the spread stays symmetric. On a page only its two
// companions are on the table; the whole collection lies around the poster.

import type { RectoFaceId } from '../sheet/ids';

export const COMPANIONS: Partial<Record<RectoFaceId, readonly [string, string]>> = {
  A1: ['uvswitch', 'donotpress'],
  B2: ['calculator', 'hourglass'],
  C1: ['book', 'blackhole'],
  D1: ['pcalamp', 'regression'],
  C2: ['life', 'voronoi'],
  D2: ['descent', 'notepad'],
  A3: ['montyhall', 'randomwalk'],
  B3: ['coin', 'dilemma'],
  C3: ['physarum', 'ferrofluid'],
  D3: ['passport', 'camera'],
  A4: ['curiosity', 'dunes'],
  B4: ['flower', 'garden'],
  C4: ['lorenz', 'chladni'],
  D4: ['paintgun', 'telescope'],
};

/** Clear space between a page and its companions, in millimetres. */
export const COMPANION_GAP = 24;
