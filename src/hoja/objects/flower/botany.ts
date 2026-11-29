// Botanical geometry for the pressed / living bloom specimen (*Cistus chartaceus*,
// sp. fict.): parametric obovate-cordate petals with dichotomous venation and a
// 34-stamen golden-angle corona that smoothly unpresses from 0 (pressed flat) to
// 1 (living bloom).

export const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

export type PetalSpec = {
  id: string;
  whorl: 'sepal' | 'outer' | 'inner';
  /** SVG path for the petal outline in figure mm, relative to corolla centre (0, 0). */
  outline: string;
  /** SVG paths for midrib & branching botanical veins. */
  veins: string[];
  /** SVG paths for UV nectar guides near the petal claw (revealed under 365 nm UV). */
  nectarGuides: string[];
  /** Final radial angle in radians. */
  angle: number;
};

export type StamenSpec = {
  index: number;
  angle: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  antherR: number;
};

const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Parametric obovate-emarginate petal contour + internal veins in local petal
 * coordinates (axis along +X from base u=0 to apex u=1), rotated to `angle`.
 */
export function buildPetal(
  id: string,
  whorl: PetalSpec['whorl'],
  angle: number,
  length: number,
  maxHalfWidth: number,
  bloom: number,
  pressSquash: number,
): PetalSpec {
  const b = Math.max(0, Math.min(1, bloom));
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  // Transform a local petal point (lx, ly) into corolla coordinates, applying
  // subtle herbarium horizontal flattening when pressed (b -> 0).
  const toWorld = (lx: number, ly: number): [number, number] => {
    const wx = lx * cos - ly * sin;
    const wy = lx * sin + ly * cos;
    // Pressed specimen sits slightly compressed along the press plane and angled slightly up.
    const sy = 1 - (1 - b) * pressSquash;
    return [r2(wx), r2(wy * sy)];
  };

  // Parametric botanical width envelope (obovate: narrow claw, wide upper blade, delicate notch).
  const steps = 14;
  const leftEdge: Array<[number, number]> = [];
  const rightEdge: Array<[number, number]> = [];

  for (let i = 0; i <= steps; i += 1) {
    const u = i / steps;
    // Obovate rose-curve silhouette with gentle petal curl at bloom = 1.
    const arch = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.72)), 0.88);
    const flute = 1 + 0.08 * Math.sin(u * Math.PI * 3) * (0.4 + 0.6 * b);
    const halfW = maxHalfWidth * arch * flute;
    // Slight emarginate indentation right at the petal apex (u = 1) for petals, sharp for sepals.
    const tipDip = whorl === 'sepal' ? 0 : (u > 0.88 ? Math.pow((u - 0.88) / 0.12, 2) * length * 0.045 : 0);
    // Perspective foreshortening as living petal cups slightly upward toward viewer.
    const cupLen = length * (1 - b * (whorl === 'inner' ? 0.12 : 0.06) * u * u);
    const lx = cupLen * u - tipDip;

    leftEdge.push(toWorld(lx, -halfW));
    rightEdge.push(toWorld(lx, halfW));
  }

  // Build closed outline going along left edge to apex, then back along right edge.
  let outline = `M${leftEdge[0][0]},${leftEdge[0][1]}`;
  for (let i = 1; i < leftEdge.length; i += 1) {
    outline += `L${leftEdge[i][0]},${leftEdge[i][1]}`;
  }
  for (let i = rightEdge.length - 1; i >= 0; i -= 1) {
    outline += `L${rightEdge[i][0]},${rightEdge[i][1]}`;
  }
  outline += 'Z';

  // Dichotomous botanical venation: central midrib + curved lateral veins.
  const veins: string[] = [];
  const [m0x, m0y] = toWorld(length * 0.06, 0);
  const [m1x, m1y] = toWorld(length * 0.88, 0);
  veins.push(`M${m0x},${m0y}L${m1x},${m1y}`);

  if (whorl !== 'sepal') {
    const anchors = [0.22, 0.42, 0.62];
    for (const u0 of anchors) {
      const u1 = Math.min(0.92, u0 + 0.28);
      const wMid = maxHalfWidth * Math.sin(Math.PI * Math.pow((u0 + u1) * 0.5, 0.72)) * 0.58;
      const wEnd = maxHalfWidth * Math.sin(Math.PI * Math.pow(u1, 0.72)) * 0.72;
      for (const side of [-1, 1]) {
        const [sx, sy] = toWorld(length * u0, 0);
        const [cx, cy] = toWorld(length * ((u0 + u1) * 0.5), side * wMid);
        const [ex, ey] = toWorld(length * u1, side * wEnd);
        veins.push(`M${sx},${sy}Q${cx},${cy} ${ex},${ey}`);
      }
    }
  }

  // UV nectar guides: basal converging striations visible under 365 nm light.
  const nectarGuides: string[] = [];
  if (whorl !== 'sepal') {
    for (const s of [-0.55, 0, 0.55]) {
      const [nx0, ny0] = toWorld(length * 0.08, s * maxHalfWidth * 0.14);
      const [nx1, ny1] = toWorld(length * 0.44, s * maxHalfWidth * 0.48);
      nectarGuides.push(`M${nx0},${ny0}L${nx1},${ny1}`);
    }
  }

  return { id, whorl, outline, veins, nectarGuides, angle };
}

/**
 * Full corolla geometry for *Cistus chartaceus* at bloom state `bloom ∈ [0, 1]`.
 * Whorls follow Fibonacci counts: 5 calyx sepals, 5 broad outer petals, 8 inner
 * petals, and 34 golden-angle stamens.
 */
export function buildCorolla(bloom: number): {
  sepals: PetalSpec[];
  outerPetals: PetalSpec[];
  innerPetals: PetalSpec[];
  stamens: StamenSpec[];
} {
  const b = Math.max(0, Math.min(1, bloom));

  // When pressed (b = 0), petals fan slightly toward the upper hemisphere of the stem;
  // as b -> 1 they open smoothly into exact rotational symmetry.
  const lerpAngle = (pressedDeg: number, openDeg: number) =>
    ((pressedDeg + (openDeg - pressedDeg) * b) * Math.PI) / 180;

  const sepals: PetalSpec[] = Array.from({ length: 5 }, (_, i) => {
    const openDeg = -90 + i * 72 + 36;
    const pressedDeg = -90 + (i - 2) * 52 + 12;
    return buildPetal(
      `sepal-${i}`,
      'sepal',
      lerpAngle(pressedDeg, openDeg),
      15.5 + b * 1.5,
      3.4,
      b,
      0.16,
    );
  });

  const outerPetals: PetalSpec[] = Array.from({ length: 5 }, (_, i) => {
    const openDeg = -90 + i * 72;
    const pressedDeg = -90 + (i - 2) * 44;
    return buildPetal(
      `outer-${i}`,
      'outer',
      lerpAngle(pressedDeg, openDeg),
      22.5 + b * 4.5,
      10.6 + b * 1.6,
      b,
      0.18,
    );
  });

  const innerPetals: PetalSpec[] = Array.from({ length: 8 }, (_, i) => {
    const openDeg = -90 + i * 45 + 22.5;
    const pressedDeg = -90 + (i - 3.5) * 28;
    return buildPetal(
      `inner-${i}`,
      'inner',
      lerpAngle(pressedDeg, openDeg),
      15.2 + b * 4.2,
      6.2 + b * 1.3,
      b,
      0.22,
    );
  });

  // 34 golden-angle stamens expanding outward from gynoecium as the flower opens.
  const stamenCount = 34;
  const stamens: StamenSpec[] = [];
  for (let k = 0; k < stamenCount; k += 1) {
    const angle = k * GOLDEN_ANGLE;
    const norm = Math.sqrt((k + 0.5) / stamenCount);
    const rInner = 1.4 + norm * 2.2;
    const rOuter = (2.6 + norm * 6.4) * (0.58 + 0.42 * b);
    const squash = 1 - (1 - b) * 0.24;
    stamens.push({
      index: k,
      angle,
      x0: r2(Math.cos(angle) * rInner),
      y0: r2(Math.sin(angle) * rInner * squash),
      x1: r2(Math.cos(angle) * rOuter),
      y1: r2(Math.sin(angle) * rOuter * squash),
      antherR: r2(0.42 + (1 - norm) * 0.24 + b * 0.14),
    });
  }

  return { sepals, outerPetals, innerPetals, stamens };
}
