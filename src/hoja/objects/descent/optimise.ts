export type Vec = [number, number];
export type Method = 'GD' | 'Momentum' | 'Adam' | 'AdamW';
export type State = { point: Vec; first: Vec; second: Vec; t: number };

export const beta1 = 0.9;
export const beta2 = 0.999;
export const epsilon = 1e-8;
export const defaultStart: Vec = [-0.1, -0.35];
export const initialState = (point: Vec): State => ({ point, first: [0, 0], second: [0, 0], t: 0 });

export function step(state: State, gradient: Vec, method: Method, rate: number, decay: number): State {
  const t = state.t + 1;
  const next = { ...initialState([0, 0]), t };
  for (const i of [0, 1] as const) {
    const p = state.point[i];
    const g = gradient[i];
    if (method === 'GD' || method === 'Momentum') {
      next.first[i] = method === 'GD' ? g : beta1 * state.first[i] + g;
      next.point[i] = p - rate * next.first[i];
      continue;
    }
    const regularised = method === 'Adam' ? g + decay * p : g;
    const m = beta1 * state.first[i] + (1 - beta1) * regularised;
    const v = beta2 * state.second[i] + (1 - beta2) * regularised ** 2;
    next.first[i] = m;
    next.second[i] = v;
    const update = (m / (1 - beta1 ** t)) / (Math.sqrt(v / (1 - beta2 ** t)) + epsilon);
    next.point[i] = (method === 'AdamW' ? p * (1 - rate * decay) : p) - rate * update;
  }
  return next;
}

export function rotate([x, y]: Vec, angle: number): Vec {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [c * x - s * y, s * x + c * y];
}

export const stiffness = 7.5;
export const centreline = (x: number) => 0.44 * Math.sin(1.6 * x) + 0.22 * x;
export const valley = (x: number) => 0.42 * (x * x - 1) ** 2 + 0.17 * (x ** 3 / 3 - x) + 0.2;

export function loss(point: Vec, angle: number) {
  const [x, y] = rotate(point, -angle);
  return valley(x) + stiffness * (y - centreline(x)) ** 2;
}

export function gradient(point: Vec, angle: number): Vec {
  const [x, y] = rotate(point, -angle);
  const dy = 2 * stiffness * (y - centreline(x));
  const dx = (x * x - 1) * (1.68 * x + 0.17) - dy * (0.704 * Math.cos(1.6 * x) + 0.22);
  return rotate([dx, dy], angle);
}
