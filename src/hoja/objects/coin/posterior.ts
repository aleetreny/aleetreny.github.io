const coefficients = [
  676.5203681218851, -1259.1392167224028, 771.3234287776531,
  -176.6150291621406, 12.507343278686905, -0.13857109526572012,
  9.984369578019572e-6, 1.5056327351493116e-7,
];

// Lanczos for z ≥ 1; this instrument only uses positive integer shapes.
function logGamma(z: number) {
  const x = z - 1;
  let sum = 0.9999999999998099;
  for (let i = 0; i < coefficients.length; i++) sum += coefficients[i] / (x + i + 1);
  const t = x + 7.5;
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(sum);
}

function fraction(a: number, b: number, x: number) {
  // Modified Lentz evaluation of the incomplete-beta continued fraction.
  const nonzero = (v: number) => Math.abs(v) < 1e-30 ? 1e-30 : v;
  let c = 1;
  let d = 1 / nonzero(1 - (a + b) * x / (a + 1));
  let value = d;
  for (let m = 1; m <= 240; m++) {
    const odd = a + 2 * m - 1;
    const even = a + 2 * m;
    const positive = m * (b - m) * x / (odd * even);
    d = 1 / nonzero(1 + positive * d);
    c = nonzero(1 + positive / c);
    value *= d * c;
    const negative = -(a + m) * (a + b + m) * x / (even * (even + 1));
    d = 1 / nonzero(1 + negative * d);
    c = nonzero(1 + negative / c);
    const change = d * c;
    value *= change;
    if (Math.abs(change - 1) < 2e-13) break;
  }
  return value;
}

export function betaCdf(x: number, a: number, b: number) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const front = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log1p(-x));
  return x < (a + 1) / (a + b + 2) ? front * fraction(a, b, x) / a : 1 - front * fraction(b, a, 1 - x) / b;
}

function quantile(p: number, a: number, b: number) {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 48; i++) {
    const mid = (lo + hi) / 2;
    if (betaCdf(mid, a, b) < p) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export function betaPosterior(heads: number, flips: number) {
  const a = 1 + heads;
  const b = 1 + flips - heads;
  return { a, b, mean: a / (a + b), lower: quantile(0.025, a, b), upper: quantile(0.975, a, b) };
}

export function halfTurns(previousHeads: boolean, nextHeads: boolean, turns: number) {
  return 2 * turns + Number(previousHeads !== nextHeads);
}
