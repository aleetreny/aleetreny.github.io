// Exact combinatorics & Monte Carlo simulation for the Birthday Paradox (365-day year).

import type { Lang } from '../../i18n';

export const DAYS = 365;
export const MIN_N = 2;
export const MAX_N = 65;

export const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

export const MONTH_SHORT: Record<Lang, readonly string[]> = {
  es: ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'],
  en: ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'],
};

export const MONTH_LETTER: Record<Lang, readonly string[]> = {
  es: ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'],
  en: ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'],
};

export type CollisionGroup = {
  day: number; // 0..364
  count: number; // >= 2
};

export type RoomDraw = {
  n: number;
  days: number[];
  collisions: CollisionGroup[];
  hasCollision: boolean;
};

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

export function clampN(n: number): number {
  if (!Number.isFinite(n)) return 23;
  return Math.max(MIN_N, Math.min(MAX_N, Math.round(n)));
}

export function pairCount(n: number): number {
  const k = Math.max(0, Math.floor(n));
  return (k * (k - 1)) / 2;
}

/** Exact probability that at least two of `n` people share a birthday in a 365-day year. */
export function exactCollisionProb(n: number): number {
  const k = Math.floor(n);
  if (k <= 1) return 0;
  if (k > DAYS) return 1;
  let noMatch = 1;
  for (let i = 0; i < k; i++) {
    noMatch *= (DAYS - i) / DAYS;
  }
  return 1 - noMatch;
}

export function formatDay(dayIndex: number, lang: Lang): string {
  let rem = ((Math.floor(dayIndex) % DAYS) + DAYS) % DAYS;
  for (let m = 0; m < 12; m++) {
    if (rem < MONTH_DAYS[m]) {
      const d = rem + 1;
      return lang === 'es' ? `${d} ${MONTH_SHORT.es[m]}` : `${MONTH_SHORT.en[m]} ${d}`;
    }
    rem -= MONTH_DAYS[m];
  }
  return lang === 'es' ? '31 DIC' : 'DEC 31';
}

export function drawRoom(n: number, seed: number): RoomDraw {
  const k = clampN(n);
  const rand = mulberry32(seed);
  const days: number[] = [];
  const counts = new Map<number, number>();
  for (let i = 0; i < k; i++) {
    const d = Math.floor(rand() * DAYS);
    days.push(d);
    counts.set(d, (counts.get(d) ?? 0) + 1);
  }
  const collisions: CollisionGroup[] = [];
  for (const [day, count] of counts.entries()) {
    if (count >= 2) collisions.push({ day, count });
  }
  collisions.sort((a, b) => b.count - a.count || a.day - b.day);
  return { n: k, days, collisions, hasCollision: collisions.length > 0 };
}

/** Run `trials` independent rooms of size `n` and return how many had >= 1 collision. */
export function simulateBatch(n: number, trials: number, seed: number): { hits: number; trials: number } {
  const k = clampN(n);
  const rand = mulberry32(seed);
  const seen = new Uint16Array(DAYS);
  let hits = 0;
  for (let t = 1; t <= trials; t++) {
    let hit = false;
    for (let i = 0; i < k; i++) {
      const d = Math.floor(rand() * DAYS);
      if (seen[d] === t) {
        hit = true;
        break;
      }
      seen[d] = t;
    }
    if (hit) hits++;
  }
  return { hits, trials };
}

/** Cumulative start day of each of the 12 months (0..364). */
export const MONTH_START_DAY: readonly number[] = (() => {
  const out: number[] = [];
  let acc = 0;
  for (let m = 0; m < 12; m++) {
    out.push(acc);
    acc += MONTH_DAYS[m];
  }
  return out;
})();
