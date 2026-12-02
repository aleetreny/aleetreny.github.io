// Step-by-step deterministic sorting engine for four classic algorithms
// racing in lockstep on the exact same N-element array. Pure, O(N) memory.

export type AlgoId = 'bubble' | 'insertion' | 'quick' | 'merge';
export type InputKind = 'random' | 'nearly' | 'reversed';

export const ARRAY_LEN = 32;

export const ALGO_META: ReadonlyArray<{ id: AlgoId; es: string; en: string; bigO: string }> = [
  { id: 'bubble', es: 'BURBUJA', en: 'BUBBLE', bigO: 'O(n²)' },
  { id: 'insertion', es: 'INSERCIÓN', en: 'INSERTION', bigO: 'O(n²)' },
  { id: 'quick', es: 'QUICKSORT', en: 'QUICKSORT', bigO: 'O(n log n)' },
  { id: 'merge', es: 'MERGESORT', en: 'MERGESORT', bigO: 'O(n log n)' },
];

export type LaneState = {
  id: AlgoId;
  values: number[];
  comparisons: number;
  writes: number;
  activeA: number;
  activeB: number;
  done: boolean;
  rank: number | null; // 1..4 once finished
  // Private algorithm cursor state
  cursor: AlgoCursor;
};

type AlgoCursor =
  | { kind: 'bubble'; end: number; i: number; swapped: boolean }
  | { kind: 'insertion'; i: number; j: number; key: number; placing: boolean }
  | {
      kind: 'quick';
      stack: Array<[number, number]>;
      phase: 'pop' | 'partition';
      lo: number;
      hi: number;
      pivot: number;
      i: number;
      j: number;
    }
  | {
      kind: 'merge';
      width: number;
      left: number;
      mid: number;
      right: number;
      lBuf: number[];
      rBuf: number[];
      li: number;
      ri: number;
      k: number;
      merging: boolean;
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

export function createDataset(kind: InputKind, seed = 42, n = ARRAY_LEN): number[] {
  const arr = Array.from({ length: n }, (_, i) => i + 1);
  if (kind === 'reversed') {
    arr.reverse();
    return arr;
  }
  const rand = mulberry32(seed);
  if (kind === 'nearly') {
    // Sorted with 4 gentle local perturbations so Insertion Sort shines
    for (let s = 0; s < 4; s++) {
      const idx = Math.floor(rand() * (n - 2));
      const tmp = arr[idx];
      arr[idx] = arr[idx + 1];
      arr[idx + 1] = tmp;
    }
    return arr;
  }
  // Fisher-Yates shuffle
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function makeCursor(id: AlgoId, values: number[]): AlgoCursor {
  const n = values.length;
  if (id === 'bubble') {
    return { kind: 'bubble', end: n - 1, i: 0, swapped: false };
  }
  if (id === 'insertion') {
    return { kind: 'insertion', i: 1, j: 0, key: values[1] ?? 0, placing: false };
  }
  if (id === 'quick') {
    return {
      kind: 'quick',
      stack: n > 1 ? [[0, n - 1]] : [],
      phase: 'pop',
      lo: 0,
      hi: n - 1,
      pivot: 0,
      i: 0,
      j: 0,
    };
  }
  return {
    kind: 'merge',
    width: 1,
    left: 0,
    mid: 0,
    right: 0,
    lBuf: [],
    rBuf: [],
    li: 0,
    ri: 0,
    k: 0,
    merging: false,
  };
}

export function createRace(kind: InputKind, seed = 42, n = ARRAY_LEN): LaneState[] {
  const base = createDataset(kind, seed, n);
  return ALGO_META.map(({ id }) => {
    const values = [...base];
    return {
      id,
      values,
      comparisons: 0,
      writes: 0,
      activeA: -1,
      activeB: -1,
      done: values.length <= 1,
      rank: values.length <= 1 ? 1 : null,
      cursor: makeCursor(id, values),
    };
  });
}

/** Advance one elementary comparison/write step for a single lane. Returns true if still running. */
export function stepLane(lane: LaneState): boolean {
  if (lane.done) return false;
  const a = lane.values;
  const n = a.length;
  const c = lane.cursor;

  if (c.kind === 'bubble') {
    if (c.end <= 0) {
      lane.done = true;
      lane.activeA = -1;
      lane.activeB = -1;
      return false;
    }
    lane.activeA = c.i;
    lane.activeB = c.i + 1;
    lane.comparisons++;
    if (a[c.i] > a[c.i + 1]) {
      const tmp = a[c.i];
      a[c.i] = a[c.i + 1];
      a[c.i + 1] = tmp;
      lane.writes += 2;
      c.swapped = true;
    }
    c.i++;
    if (c.i >= c.end) {
      if (!c.swapped) {
        lane.done = true;
        lane.activeA = -1;
        lane.activeB = -1;
        return false;
      }
      c.end--;
      c.i = 0;
      c.swapped = false;
      if (c.end <= 0) {
        lane.done = true;
        lane.activeA = -1;
        lane.activeB = -1;
        return false;
      }
    }
    return true;
  }

  if (c.kind === 'insertion') {
    if (c.i >= n) {
      lane.done = true;
      lane.activeA = -1;
      lane.activeB = -1;
      return false;
    }
    if (!c.placing) {
      c.key = a[c.i];
      c.j = c.i - 1;
      c.placing = true;
    }
    lane.activeA = Math.max(0, c.j);
    lane.activeB = c.j + 1;
    lane.comparisons++;
    if (c.j >= 0 && a[c.j] > c.key) {
      a[c.j + 1] = a[c.j];
      lane.writes++;
      c.j--;
      if (c.j < 0) {
        a[0] = c.key;
        lane.writes++;
        c.i++;
        c.placing = false;
      }
    } else {
      a[c.j + 1] = c.key;
      lane.writes++;
      c.i++;
      c.placing = false;
    }
    if (c.i >= n && !c.placing) {
      lane.done = true;
      lane.activeA = -1;
      lane.activeB = -1;
      return false;
    }
    return true;
  }

  if (c.kind === 'quick') {
    if (c.phase === 'pop') {
      while (c.stack.length > 0) {
        const [lo, hi] = c.stack.pop()!;
        if (lo < hi) {
          // Median-of-three pivot swap into hi for stable O(n log n) on reversed arrays
          const mid = (lo + hi) >> 1;
          if (a[mid] < a[lo]) {
            const t = a[mid]; a[mid] = a[lo]; a[lo] = t; lane.writes += 2;
          }
          if (a[hi] < a[lo]) {
            const t = a[hi]; a[hi] = a[lo]; a[lo] = t; lane.writes += 2;
          }
          if (a[mid] < a[hi]) {
            const t = a[mid]; a[mid] = a[hi]; a[hi] = t; lane.writes += 2;
          }
          c.lo = lo;
          c.hi = hi;
          c.pivot = a[hi];
          c.i = lo;
          c.j = lo;
          c.phase = 'partition';
          break;
        }
      }
      if (c.phase === 'pop') {
        lane.done = true;
        lane.activeA = -1;
        lane.activeB = -1;
        return false;
      }
    }

    if (c.j < c.hi) {
      lane.activeA = c.j;
      lane.activeB = c.hi;
      lane.comparisons++;
      if (a[c.j] <= c.pivot) {
        if (c.i !== c.j) {
          const t = a[c.i];
          a[c.i] = a[c.j];
          a[c.j] = t;
          lane.writes += 2;
        }
        c.i++;
      }
      c.j++;
      return true;
    }

    // Place pivot at its final slot c.i
    if (c.i !== c.hi) {
      const t = a[c.i];
      a[c.i] = a[c.hi];
      a[c.hi] = t;
      lane.writes += 2;
    }
    lane.activeA = c.i;
    lane.activeB = c.hi;
    const p = c.i;
    if (p + 1 < c.hi) c.stack.push([p + 1, c.hi]);
    if (c.lo < p - 1) c.stack.push([c.lo, p - 1]);
    c.phase = 'pop';
    if (c.stack.length === 0) {
      lane.done = true;
      lane.activeA = -1;
      lane.activeB = -1;
      return false;
    }
    return true;
  }

  // Bottom-up iterative Mergesort
  if (!c.merging) {
    while (c.width < n) {
      if (c.left < n - c.width) {
        c.mid = c.left + c.width;
        c.right = Math.min(c.left + 2 * c.width, n);
        c.lBuf = a.slice(c.left, c.mid);
        c.rBuf = a.slice(c.mid, c.right);
        c.li = 0;
        c.ri = 0;
        c.k = c.left;
        c.merging = true;
        break;
      }
      c.width *= 2;
      c.left = 0;
    }
    if (!c.merging) {
      lane.done = true;
      lane.activeA = -1;
      lane.activeB = -1;
      return false;
    }
  }

  lane.activeA = c.k;
  lane.activeB = Math.min(n - 1, c.mid + c.ri);
  if (c.li < c.lBuf.length && c.ri < c.rBuf.length) {
    lane.comparisons++;
    if (c.lBuf[c.li] <= c.rBuf[c.ri]) {
      a[c.k] = c.lBuf[c.li++];
    } else {
      a[c.k] = c.rBuf[c.ri++];
    }
    lane.writes++;
    c.k++;
  } else if (c.li < c.lBuf.length) {
    a[c.k] = c.lBuf[c.li++];
    lane.writes++;
    c.k++;
  } else if (c.ri < c.rBuf.length) {
    a[c.k] = c.rBuf[c.ri++];
    lane.writes++;
    c.k++;
  }

  if (c.k >= c.right) {
    c.merging = false;
    c.left += 2 * c.width;
    if (c.left >= n - c.width) {
      c.width *= 2;
      c.left = 0;
    }
    if (c.width >= n) {
      lane.done = true;
      lane.activeA = -1;
      lane.activeB = -1;
      return false;
    }
  }
  return true;
}

/** Step all 4 lanes by `steps` operations, assigning finish ranks 1..4 cleanly. */
export function stepRace(lanes: LaneState[], steps = 1): boolean {
  let anyRunning = false;
  for (let s = 0; s < steps; s++) {
    anyRunning = false;
    let finishedCount = lanes.filter((l) => l.rank !== null).length;
    for (const lane of lanes) {
      if (lane.done) continue;
      const stillRunning = stepLane(lane);
      if (!stillRunning && lane.rank === null) {
        finishedCount += 1;
        lane.rank = finishedCount;
      } else if (stillRunning) {
        anyRunning = true;
      }
    }
    if (!anyRunning) break;
  }
  return anyRunning;
}

export function isSorted(values: readonly number[]): boolean {
  for (let i = 1; i < values.length; i++) {
    if (values[i] < values[i - 1]) return false;
  }
  return true;
}
