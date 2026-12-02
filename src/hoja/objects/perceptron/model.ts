// Real 2-layer MLP (2 -> H -> 1) with tanh hidden units, sigmoid output,
// analytic backpropagation, and Adam optimization. Pure, deterministic, no DOM.

export type PresetId = 'xor' | 'ring' | 'moons' | 'spiral';
export type HiddenCount = 1 | 3 | 6;

export type SamplePoint = {
  id: number;
  x: number; // [-1, 1]
  y: number; // [-1, 1]
  label: 0 | 1;
};

export type NeuralNet = {
  hidden: HiddenCount;
  // Input -> hidden: H x 2 weights + H biases
  w1: Float64Array;
  b1: Float64Array;
  // Hidden -> output: H weights + 1 bias
  w2: Float64Array;
  b2: number;
  // Adam first and second moments
  mW1: Float64Array;
  vW1: Float64Array;
  mB1: Float64Array;
  vB1: Float64Array;
  mW2: Float64Array;
  vW2: Float64Array;
  mB2: number;
  vB2: number;
  epoch: number;
  loss: number;
  accuracy: number;
  // Last evaluated hidden activations (for live visualization)
  lastHidden: Float64Array;
};

export const MAX_POINTS = 40;
export const MIN_POINTS = 2;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clampCoord(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(-0.92, Math.min(0.92, v));
}

export function createPreset(preset: PresetId): SamplePoint[] {
  const rand = mulberry32(
    preset === 'xor' ? 104729 : preset === 'ring' ? 224737 : preset === 'moons' ? 350377 : 479909,
  );
  const pts: SamplePoint[] = [];
  let id = 1;

  if (preset === 'xor') {
    const centers: Array<[number, number, 0 | 1]> = [
      [-0.5, -0.5, 0],
      [0.5, 0.5, 0],
      [-0.5, 0.5, 1],
      [0.5, -0.5, 1],
    ];
    for (const [cx, cy, label] of centers) {
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2 + rand() * 0.6;
        const rad = 0.08 + rand() * 0.19;
        pts.push({
          id: id++,
          x: clampCoord(cx + Math.cos(ang) * rad),
          y: clampCoord(cy + Math.sin(ang) * rad),
          label,
        });
      }
    }
    return pts;
  }

  if (preset === 'ring') {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      const r = 0.14 + (i % 2) * 0.13;
      pts.push({ id: id++, x: clampCoord(Math.cos(a) * r), y: clampCoord(Math.sin(a) * r), label: 1 });
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.1;
      const r = 0.66 + (rand() - 0.5) * 0.1;
      pts.push({ id: id++, x: clampCoord(Math.cos(a) * r), y: clampCoord(Math.sin(a) * r), label: 0 });
    }
    return pts;
  }

  if (preset === 'moons') {
    for (let i = 0; i < 10; i++) {
      const t = (i / 9) * Math.PI;
      const jx = (rand() - 0.5) * 0.06;
      const jy = (rand() - 0.5) * 0.06;
      pts.push({
        id: id++,
        x: clampCoord(Math.cos(t) * 0.52 - 0.22 + jx),
        y: clampCoord(-Math.sin(t) * 0.52 + 0.16 + jy),
        label: 0,
      });
    }
    for (let i = 0; i < 10; i++) {
      const t = (i / 9) * Math.PI;
      const jx = (rand() - 0.5) * 0.06;
      const jy = (rand() - 0.5) * 0.06;
      pts.push({
        id: id++,
        x: clampCoord(-Math.cos(t) * 0.52 + 0.22 + jx),
        y: clampCoord(Math.sin(t) * 0.52 - 0.16 + jy),
        label: 1,
      });
    }
    return pts;
  }

  // Two-arm Archimedean spiral (gentle enough for 6 hidden tanh neurons to separate cleanly)
  for (let i = 0; i < 10; i++) {
    const u = i / 9;
    const r = 0.15 + u * 0.68;
    const a = u * Math.PI * 1.45 + 0.25;
    pts.push({ id: id++, x: clampCoord(Math.cos(a) * r), y: clampCoord(Math.sin(a) * r), label: 0 });
    pts.push({
      id: id++,
      x: clampCoord(Math.cos(a + Math.PI) * r),
      y: clampCoord(Math.sin(a + Math.PI) * r),
      label: 1,
    });
  }
  return pts;
}

export function createNet(hidden: HiddenCount, seed = 202604): NeuralNet {
  const rand = mulberry32(seed + hidden * 977);
  const w1 = new Float64Array(hidden * 2);
  const b1 = new Float64Array(hidden);
  const w2 = new Float64Array(hidden);

  // Spread initial hidden neuron orientations around the circle so training
  // converges briskly without dead symmetry traps.
  for (let h = 0; h < hidden; h++) {
    const theta = (h / hidden) * Math.PI + (rand() - 0.5) * 0.35;
    const mag = 1.2 + rand() * 0.5;
    w1[h * 2] = Math.cos(theta) * mag;
    w1[h * 2 + 1] = Math.sin(theta) * mag;
    b1[h] = (rand() - 0.5) * 0.6;
    w2[h] = (h % 2 === 0 ? 1 : -1) * (0.7 + rand() * 0.5);
  }

  return {
    hidden,
    w1,
    b1,
    w2,
    b2: 0,
    mW1: new Float64Array(hidden * 2),
    vW1: new Float64Array(hidden * 2),
    mB1: new Float64Array(hidden),
    vB1: new Float64Array(hidden),
    mW2: new Float64Array(hidden),
    vW2: new Float64Array(hidden),
    mB2: 0,
    vB2: 0,
    epoch: 0,
    loss: Math.LN2,
    accuracy: 0.5,
    lastHidden: new Float64Array(hidden),
  };
}

function sigmoid(z: number): number {
  if (z >= 0) {
    const e = Math.exp(-z);
    return 1 / (1 + e);
  }
  const e = Math.exp(z);
  return e / (1 + e);
}

export function predict(net: NeuralNet, x: number, y: number): number {
  const H = net.hidden;
  let out = net.b2;
  for (let h = 0; h < H; h++) {
    const a = Math.tanh(net.w1[h * 2] * x + net.w1[h * 2 + 1] * y + net.b1[h]);
    out += net.w2[h] * a;
  }
  return sigmoid(out);
}

export function evaluateMetrics(net: NeuralNet, points: readonly SamplePoint[]): { loss: number; accuracy: number } {
  if (points.length === 0) return { loss: 0, accuracy: 1 };
  let loss = 0;
  let correct = 0;
  const eps = 1e-7;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const yhat = predict(net, p.x, p.y);
    const yc = Math.max(eps, Math.min(1 - eps, yhat));
    loss -= p.label === 1 ? Math.log(yc) : Math.log(1 - yc);
    if ((yhat >= 0.5 ? 1 : 0) === p.label) correct++;
  }
  return { loss: loss / points.length, accuracy: correct / points.length };
}

/** Run `steps` epochs of full-batch Adam with tiny L2 decay. Mutates `net` in place. */
export function trainSteps(net: NeuralNet, points: readonly SamplePoint[], steps = 1, lr = 0.085): void {
  const n = points.length;
  if (n === 0) return;

  const H = net.hidden;
  const gW1 = new Float64Array(H * 2);
  const gB1 = new Float64Array(H);
  const gW2 = new Float64Array(H);
  const act = new Float64Array(H);
  const l2 = 0.0008;
  const b1m = 0.9;
  const b2m = 0.999;
  const eps = 1e-8;

  for (let s = 0; s < steps; s++) {
    gW1.fill(0);
    gB1.fill(0);
    gW2.fill(0);
    let gB2 = 0;
    let totalLoss = 0;
    let correct = 0;
    net.lastHidden.fill(0);

    for (let i = 0; i < n; i++) {
      const pt = points[i];
      let zOut = net.b2;
      for (let h = 0; h < H; h++) {
        const a = Math.tanh(net.w1[h * 2] * pt.x + net.w1[h * 2 + 1] * pt.y + net.b1[h]);
        act[h] = a;
        net.lastHidden[h] += Math.abs(a);
        zOut += net.w2[h] * a;
      }
      const yhat = sigmoid(zOut);
      const yc = Math.max(1e-7, Math.min(1 - 1e-7, yhat));
      totalLoss -= pt.label === 1 ? Math.log(yc) : Math.log(1 - yc);
      if ((yhat >= 0.5 ? 1 : 0) === pt.label) correct++;

      // dL/dzOut for binary cross-entropy + sigmoid is simply (yhat - y)
      const dz = (yhat - pt.label) / n;
      gB2 += dz;
      for (let h = 0; h < H; h++) {
        gW2[h] += dz * act[h];
        const dh = dz * net.w2[h] * (1 - act[h] * act[h]);
        gB1[h] += dh;
        gW1[h * 2] += dh * pt.x;
        gW1[h * 2 + 1] += dh * pt.y;
      }
    }

    net.epoch += 1;
    const bc1 = 1 - Math.pow(b1m, net.epoch);
    const bc2 = 1 - Math.pow(b2m, net.epoch);

    for (let i = 0; i < H * 2; i++) {
      const g = gW1[i] + l2 * net.w1[i];
      net.mW1[i] = b1m * net.mW1[i] + (1 - b1m) * g;
      net.vW1[i] = b2m * net.vW1[i] + (1 - b2m) * g * g;
      const upd = (lr * (net.mW1[i] / bc1)) / (Math.sqrt(net.vW1[i] / bc2) + eps);
      net.w1[i] = Math.max(-14, Math.min(14, net.w1[i] - upd));
    }
    for (let h = 0; h < H; h++) {
      const gb = gB1[h];
      net.mB1[h] = b1m * net.mB1[h] + (1 - b1m) * gb;
      net.vB1[h] = b2m * net.vB1[h] + (1 - b2m) * gb * gb;
      net.b1[h] = Math.max(-12, Math.min(12, net.b1[h] - (lr * (net.mB1[h] / bc1)) / (Math.sqrt(net.vB1[h] / bc2) + eps)));

      const gw = gW2[h] + l2 * net.w2[h];
      net.mW2[h] = b1m * net.mW2[h] + (1 - b1m) * gw;
      net.vW2[h] = b2m * net.vW2[h] + (1 - b2m) * gw * gw;
      net.w2[h] = Math.max(-14, Math.min(14, net.w2[h] - (lr * (net.mW2[h] / bc1)) / (Math.sqrt(net.vW2[h] / bc2) + eps)));
      net.lastHidden[h] /= n;
    }
    net.mB2 = b1m * net.mB2 + (1 - b1m) * gB2;
    net.vB2 = b2m * net.vB2 + (1 - b2m) * gB2 * gB2;
    net.b2 = Math.max(-12, Math.min(12, net.b2 - (lr * (net.mB2 / bc1)) / (Math.sqrt(net.vB2 / bc2) + eps)));

    net.loss = totalLoss / n;
    net.accuracy = correct / n;
  }
}

export type HyperplaneSegment = { x1: number; y1: number; x2: number; y2: number };

/** Clip hidden neuron zero-line `w0*x + w1*y + b = 0` to the square `[-1, 1]^2`. */
export function hiddenHyperplanes(net: NeuralNet): HyperplaneSegment[] {
  const segs: HyperplaneSegment[] = [];
  for (let h = 0; h < net.hidden; h++) {
    const a = net.w1[h * 2];
    const b = net.w1[h * 2 + 1];
    const c = net.b1[h];
    if (Math.hypot(a, b) < 1e-4) continue;
    const hits: Array<[number, number]> = [];
    if (Math.abs(b) > 1e-5) {
      for (const x of [-1, 1]) {
        const y = -(a * x + c) / b;
        if (y >= -1 && y <= 1) hits.push([x, y]);
      }
    }
    if (Math.abs(a) > 1e-5) {
      for (const y of [-1, 1]) {
        const x = -(b * y + c) / a;
        if (x > -1 && x < 1) hits.push([x, y]);
      }
    }
    if (hits.length >= 2) {
      segs.push({ x1: hits[0][0], y1: hits[0][1], x2: hits[1][0], y2: hits[1][1] });
    }
  }
  return segs;
}

/** Sample probability field on a `grid × grid` lattice over `[-1, 1]^2`. */
export function sampleField(net: NeuralNet, grid: number, out: Float32Array): Float32Array {
  for (let j = 0; j < grid; j++) {
    const y = -1 + (2 * (j + 0.5)) / grid;
    for (let i = 0; i < grid; i++) {
      const x = -1 + (2 * (i + 0.5)) / grid;
      out[j * grid + i] = predict(net, x, y);
    }
  }
  return out;
}
