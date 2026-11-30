// Exact Raup (1966) logarithmic spiral shell geometry for Nautilus pompilius
// and comparative coiled cephalopod / golden spiral morphs.
//
// In polar coordinates r(θ) = a * exp(b * θ), the whorl expansion rate per full
// revolution is W = exp(2π b), giving b = ln(W) / (2π), constant tangential
// pitch angle α = atan(1 / b), and self-similar chamber volume ratio exp(3 b Δθ).

export type ShellMorphId = 'nautilus' | 'ammonite' | 'golden';

export type ShellMorph = {
  id: ShellMorphId;
  taxon: string;
  /** Whorl expansion rate W = r(θ + 2π) / r(θ). */
  whorlRate: number;
  /** Chambers per full revolution. */
  chambersPerWhorl: number;
  /** Total spiral angular span in radians. */
  turns: number;
};

const PHI = (1 + Math.sqrt(5)) / 2;

export const SHELL_MORPHS: Record<ShellMorphId, ShellMorph> = {
  nautilus: {
    id: 'nautilus',
    taxon: 'Nautilus pompilius',
    whorlRate: 3.1,
    chambersPerWhorl: 16,
    turns: 2.85,
  },
  ammonite: {
    id: 'ammonite',
    taxon: 'Dactylioceras sp.',
    whorlRate: 1.95,
    chambersPerWhorl: 20,
    turns: 3.6,
  },
  golden: {
    id: 'golden',
    taxon: 'Spira mirabilis (φ⁴)',
    whorlRate: PHI ** 4, // ≈ 6.8541
    chambersPerWhorl: 12,
    turns: 2.15,
  },
};

export function growthConstant(whorlRate: number): number {
  return Math.log(whorlRate) / (2 * Math.PI);
}

/** Constant equiangular spiral angle (degrees) between radius vector and tangent. */
export function spiralAngleDeg(whorlRate: number): number {
  const b = growthConstant(whorlRate);
  return (Math.atan(1 / b) * 180) / Math.PI;
}

/** Consecutive chamber volume ratio V_{k+1} / V_k = exp(3 b Δθ). */
export function chamberVolumeRatio(whorlRate: number, chambersPerWhorl: number): number {
  const b = growthConstant(whorlRate);
  const dTheta = (2 * Math.PI) / chambersPerWhorl;
  return Math.exp(3 * b * dTheta);
}

export type SeptumArc = {
  index: number;
  path: string;
  siphunclePoint: { x: number; y: number };
};

export type StripeBand = {
  path: string;
};

export type ShellGeometry = {
  outerSpiral: string;
  innerSpiral: string;
  shellClosedOutline: string;
  siphunclePath: string;
  septa: SeptumArc[];
  stripes: StripeBand[];
  /** Reference outer point and tangent construction line to illustrate constant angle α. */
  angleMark: { px: number; py: number; tx: number; ty: number };
  b: number;
  alphaDeg: number;
  volumeRatio: number;
};

/** Generate exact SVG paths in mm centred at (0, 0) fitting within `maxRadius` mm. */
export function buildShellGeometry(morph: ShellMorph, maxRadius = 35.5): ShellGeometry {
  const b = growthConstant(morph.whorlRate);
  const thetaMax = morph.turns * Math.PI * 2;
  const a = maxRadius / Math.exp(b * thetaMax);
  const rAt = (th: number) => a * Math.exp(b * th);
  const ptAt = (th: number, r = rAt(th)) => ({ x: r * Math.cos(th), y: r * Math.sin(th) });

  const steps = 220;
  const outerPts: { x: number; y: number }[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const th = (i / steps) * thetaMax;
    outerPts.push(ptAt(th));
  }

  const innerStart = Math.max(0, thetaMax - Math.PI * 2);
  const innerPts: { x: number; y: number }[] = [];
  for (let i = 0; i <= 90; i += 1) {
    const th = innerStart + (i / 90) * Math.PI * 2;
    const prevR = th >= Math.PI * 2 ? rAt(th - Math.PI * 2) : a * 0.4;
    innerPts.push(ptAt(th, prevR));
  }

  const toPath = (pts: readonly { x: number; y: number }[]) =>
    pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ');

  // Closed outer silhouette of the final living whorl (last 2π + aperture lip back to inner whorl)
  const rimPts: { x: number; y: number }[] = [];
  for (let i = 0; i <= 140; i += 1) {
    const th = innerStart + (i / 140) * Math.PI * 2;
    rimPts.push(ptAt(th));
  }
  const innerEndPt = ptAt(thetaMax, rAt(thetaMax - Math.PI * 2));
  const shellClosedOutline = `${toPath(rimPts)} L${innerEndPt.x.toFixed(2)},${innerEndPt.y.toFixed(2)} Z`;

  // Living body chamber occupies the final ~115° (2.0 rad); septa fill earlier camerae.
  const bodyChamberSpan = 1.95;
  const dTheta = (2 * Math.PI) / morph.chambersPerWhorl;
  const septa: SeptumArc[] = [];
  const siphunclePts: { x: number; y: number }[] = [];

  const firstSeptumTheta = Math.PI * 2 + 0.15;
  const lastSeptumTheta = thetaMax - bodyChamberSpan;
  let idx = 0;
  for (let th = firstSeptumTheta; th <= lastSeptumTheta + 1e-6; th += dTheta) {
    const rOut = rAt(th);
    const rIn = rAt(th - Math.PI * 2);
    const pOut = ptAt(th, rOut);
    const pIn = ptAt(th, rIn);
    // Authentic adapically concave septum: quadratic Bézier bowed backward (−0.22 rad)
    const rMid = (rOut + rIn) * 0.5;
    const ctrl = ptAt(th - 0.28, rMid * 0.96);
    const siphR = rIn + (rOut - rIn) * 0.54;
    const siphPt = ptAt(th - 0.12, siphR);
    septa.push({
      index: idx,
      path: `M${pIn.x.toFixed(2)},${pIn.y.toFixed(2)} Q${ctrl.x.toFixed(2)},${ctrl.y.toFixed(2)} ${pOut.x.toFixed(2)},${pOut.y.toFixed(2)}`,
      siphunclePoint: siphPt,
    });
    siphunclePts.push(siphPt);
    idx += 1;
  }

  // Exterior tiger-flame periostracum stripes across the exposed final whorl
  const stripes: StripeBand[] = [];
  const stripeCount = 15;
  for (let i = 0; i < stripeCount; i += 1) {
    const t0 = innerStart + ((i + 0.15) / stripeCount) * (Math.PI * 2 - 0.25);
    const t1 = t0 + 0.14;
    const rOut0 = rAt(t0);
    const rOut1 = rAt(t1);
    const rIn0 = rAt(t0 - Math.PI * 2) + (rOut0 - rAt(t0 - Math.PI * 2)) * 0.18;
    const p0 = ptAt(t0, rOut0);
    const p1 = ptAt(t1, rOut1);
    const pMid = ptAt((t0 + t1) * 0.5 - 0.11, (rOut0 + rIn0) * 0.52);
    const pIn = ptAt(t0 + 0.04, rIn0);
    stripes.push({
      path: `M${p0.x.toFixed(2)},${p0.y.toFixed(2)} L${p1.x.toFixed(2)},${p1.y.toFixed(2)} Q${pMid.x.toFixed(2)},${pMid.y.toFixed(2)} ${pIn.x.toFixed(2)},${pIn.y.toFixed(2)} Z`,
    });
  }

  // Reference tangent construction near θ = θ_max - 0.55 rad
  const refTh = thetaMax - 0.55;
  const refR = rAt(refTh);
  const refP = ptAt(refTh, refR);
  // Derivative dr/dθ = b*r -> tangent vector = (b cos θ - sin θ, b sin θ + cos θ)
  const dx = b * Math.cos(refTh) - Math.sin(refTh);
  const dy = b * Math.sin(refTh) + Math.cos(refTh);
  const norm = Math.hypot(dx, dy) || 1;

  return {
    outerSpiral: toPath(outerPts),
    innerSpiral: toPath(innerPts),
    shellClosedOutline,
    siphunclePath: toPath(siphunclePts),
    septa,
    stripes,
    angleMark: {
      px: refP.x,
      py: refP.y,
      tx: refP.x + (dx / norm) * 14,
      ty: refP.y + (dy / norm) * 14,
    },
    b,
    alphaDeg: spiralAngleDeg(morph.whorlRate),
    volumeRatio: chamberVolumeRatio(morph.whorlRate, morph.chambersPerWhorl),
  };
}
