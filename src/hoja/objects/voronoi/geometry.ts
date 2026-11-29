export type Point = { x: number; y: number };
export type Triangle = [number, number, number];

const bits = new DataView(new ArrayBuffer(8));

/** Convert IEEE doubles to integers at their common binary exponent. Used
 *  only when the floating-point predicate cannot certify its own sign. */
function exactCoordinates(points: Point[]) {
  const values = points.flatMap(({ x, y }) => [x, y]).map((v) => {
    bits.setFloat64(0, v);
    const raw = bits.getBigUint64(0);
    const exponent = Number((raw >> 52n) & 2047n);
    const significand = (raw & ((1n << 52n) - 1n)) | (exponent ? 1n << 52n : 0n);
    return { m: raw >> 63n ? -significand : significand, e: Math.max(1, exponent) - 1075 };
  });
  const exponent = Math.min(0, ...values.filter(({ m }) => m !== 0n).map(({ e }) => e));
  return values.map(({ m, e }) => m === 0n ? 0n : m << BigInt(e - exponent));
}

const sign = (v: bigint) => v > 0n ? 1 : v < 0n ? -1 : 0;

export function orient(a: Point, b: Point, c: Point): number {
  const l = (a.x - c.x) * (b.y - c.y);
  const r = (a.y - c.y) * (b.x - c.x);
  if (Math.abs(l - r) > 1e-15 * (Math.abs(l) + Math.abs(r))) return Math.sign(l - r);
  const [ax, ay, bx, by, cx, cy] = exactCoordinates([a, b, c]);
  return sign((ax - cx) * (by - cy) - (ay - cy) * (bx - cx));
}

/** Positive inside the circumcircle of counter-clockwise a, b, c. */
export function inCircle(a: Point, b: Point, c: Point, p: Point): number {
  const ax = a.x - p.x, ay = a.y - p.y;
  const bx = b.x - p.x, by = b.y - p.y;
  const cx = c.x - p.x, cy = c.y - p.y;
  const aa = ax * ax + ay * ay, bb = bx * bx + by * by, cc = cx * cx + cy * cy;
  const det = aa * (bx * cy - by * cx) + bb * (cx * ay - cy * ax) + cc * (ax * by - ay * bx);
  const bound = aa * (Math.abs(bx * cy) + Math.abs(by * cx))
    + bb * (Math.abs(cx * ay) + Math.abs(cy * ax)) + cc * (Math.abs(ax * by) + Math.abs(ay * bx));
  if (Math.abs(det) > 2e-15 * bound) return Math.sign(det);
  const [x, y, j, k, u, v, px, py] = exactCoordinates([a, b, c, p]);
  const dx = x - px, dy = y - py, ex = j - px, ey = k - py, fx = u - px, fy = v - py;
  return sign((dx * dx + dy * dy) * (ex * fy - ey * fx)
    + (ex * ex + ey * ey) * (fx * dy - fy * dx)
    + (fx * fx + fy * fy) * (dx * ey - dy * ex));
}

export function delaunay(seeds: Point[]) {
  const seen = new Set<string>();
  const indices = seeds.flatMap(({ x, y }, i) => {
    const key = `${x}:${y}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return [i];
  });
  // The card input has a 1.5 mm margin. The Lloyd centroids stay inside
  // the card. Use an artificial hull wide enough for the circumcircles of
  // even nearly collinear input, with finite products in the fast predicate.
  const extent = 2 ** 150;
  const end = seeds.length;
  const points = [...seeds, { x: -extent, y: -extent }, { x: extent, y: -extent }, { x: 0, y: extent }];
  let mesh: Triangle[] = [[end, end + 1, end + 2]];
  for (const i of indices) {
    const kept: Triangle[] = [];
    const boundary = new Map<string, [number, number]>();
    for (const triangle of mesh) {
      const [a, b, c] = triangle;
      if (inCircle(points[a], points[b], points[c], points[i]) <= 0) {
        kept.push(triangle);
        continue;
      }
      for (const [j, k] of [[a, b], [b, c], [c, a]]) {
        const key = edgeKey(j, k);
        if (!boundary.delete(key)) boundary.set(key, [j, k]);
      }
    }
    for (const [a, b] of boundary.values()) {
      const orientation = orient(points[a], points[b], points[i]);
      if (orientation !== 0) kept.push(orientation > 0 ? [a, b, i] : [b, a, i]);
    }
    mesh = kept;
  }
  const triangles = mesh.filter((t) => t.every((i) => i < end));
  const edges = new Map<string, [number, number]>();
  for (const [a, b, c] of triangles) {
    for (const [i, j] of [[a, b], [b, c], [c, a]]) edges.set(edgeKey(i, j), [i, j]);
  }
  if (triangles.length === 0) {
    // The one-dimensional dual consists of adjacent sites in sorted order.
    const order = indices.sort((a, b) => seeds[a].x - seeds[b].x || seeds[a].y - seeds[b].y);
    for (let i = 1; i < order.length; i++) edges.set(edgeKey(order[i - 1], order[i]), [order[i - 1], order[i]]);
  }
  return { triangles, edges: [...edges.values()] };
}

const edgeKey = (a: number, b: number) => a < b ? `${a}:${b}` : `${b}:${a}`;

export function voronoi(seeds: Point[], w: number, h: number) {
  return seeds.map((a, i) => {
    let polygon: Point[] = [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }];
    for (let j = 0; j < seeds.length && polygon.length; j++) {
      if (j === i) continue;
      const b = seeds[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      if (dx === 0 && dy === 0) {
        if (j < i) return [];
        continue;
      }
      const midX = a.x + dx / 2, midY = a.y + dy / 2;
      const side = (p: Point) => (p.x - midX) * dx + (p.y - midY) * dy;
      const clipped: Point[] = [];
      for (let k = 0; k < polygon.length; k++) {
        const p = polygon[k], q = polygon[(k + 1) % polygon.length];
        const dp = side(p), dq = side(q);
        if (dp <= 0) clipped.push(p);
        if ((dp < 0 && dq > 0) || (dp > 0 && dq < 0)) {
          const t = dp / (dp - dq);
          clipped.push({ x: p.x + t * (q.x - p.x), y: p.y + t * (q.y - p.y) });
        }
      }
      polygon = clipped;
    }
    return polygon;
  });
}

export function centroid(polygon: Point[]): Point | undefined {
  if (polygon.length < 3) return;
  const origin = polygon[0];
  let area = 0, x = 0, y = 0;
  for (let i = 1; i + 1 < polygon.length; i++) {
    const a = polygon[i], b = polygon[i + 1];
    const ax = a.x - origin.x, ay = a.y - origin.y, bx = b.x - origin.x, by = b.y - origin.y;
    const weight = ax * by - ay * bx;
    area += weight;
    x += weight * (ax + bx);
    y += weight * (ay + by);
  }
  if (area !== 0) return { x: origin.x + x / (3 * area), y: origin.y + y / (3 * area) };
}
