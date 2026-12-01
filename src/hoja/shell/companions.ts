// Two objects keep each page company, one either side, chosen for the page
// and matched in size so the spread stays symmetric. On a page only its two
// companions are on the table; the whole collection lies around the poster.

import type { RectoFaceId } from '../sheet/ids';

export const COMPANIONS: Partial<Record<RectoFaceId, readonly [string, string]>> = {
  A1: ['uvswitch', 'splitflap'],    // 86×86 & 86×86 mm — the room's light and its hello
  B2: ['simpson', 'benford'],       // 105×74 & 105×74 mm — analytics paradox & forensic finance
  C1: ['regression', 'pcalamp'],    // 105×74 & 105×74 mm — robust econometrics & PCA
  D1: ['descent', 'braess'],        // 148×105 & 148×105 mm — optimisers & network policy paradox
  C2: ['petri', 'chladni'],         // 90×90 & 100×100 mm — morphogenesis & acoustic eigenmodes
  D2: ['life', 'voronoi'],          // 74×105 & 74×105 mm — cellular automata & computational geometry
  A3: ['montyhall', 'randomwalk'],  // 105×74 & 105×74 mm — probability paradox & stochastic walks
  B3: ['calculator', 'hourglass'],  // 70×120 & 60×120 mm — base-13 pricing arithmetic & granular time
  C3: ['galton', 'buffon'],         // 74×105 & 74×105 mm — hands-on CLT & π classroom experiments
  D3: ['physarum', 'ferrofluid'],   // 60×60 & 70×70 mm — bio transit routing & magnetic fields
  A4: ['illusion', 'dunes'],        // 105×74 & 105×74 mm — perceptual framing & wind-shaped patterns
  B4: ['flower', 'nautilus'],       // 105×148 & 105×148 mm — twin botanical & marine specimen plates
  C4: ['lorenz', 'epicycles'],      // 120×120 & 120×120 mm — chaos cup & Fourier harmonic waves
  D4: ['blackhole', 'saturn'],      // 105×148 & 105×148 mm — twin relativistic & planetary plates
};

/** Clear space between a page and its companions, in millimetres. */
export const COMPANION_GAP = 24;
