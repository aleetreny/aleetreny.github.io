// Pocket calculator arithmetic engine.
//
// Honours real algebraic operator precedence (× and ÷ bind tighter than + and −),
// floating-point display rounding (0.1 + 0.2 → 0.3), %, ±, C / AC, repeated =,
// and a subtle Douglas Adams nod: 6 × 9 computes honest 54 in base 10, while
// lighting a quiet `B13` indicator; switching to base 13 converts the readout
// honestly to base 13, where 6 × 9 = 42₁₃ (4·13 + 2 = 54).

export type CalcOp = '+' | '−' | '×' | '÷';

export type CalcKey =
  | '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9'
  | '.' | '+' | '−' | '×' | '÷' | '=' | '%' | '±' | 'C' | 'AC' | 'BS';

export type CalcState = {
  /** Stack of alternating [num, op, num, op, ...] awaiting completion. */
  values: number[];
  ops: CalcOp[];
  /** Current editable entry string in base 10. */
  entry: string;
  /** True when the next digit replaces `entry` instead of appending. */
  fresh: boolean;
  /** True when `entry` holds an evaluated result (after `=`). */
  justEvaluated: boolean;
  /** Last binary operation for repeated `=` presses. */
  lastOp: { op: CalcOp; rhs: number } | null;
  /** Error state (e.g. divide by zero, overflow). */
  error: boolean;
  /** Compact expression tape shown above the seven-segment digits. */
  tape: string;
  /** True after computing 6 × 9 or 9 × 6: illuminates the quiet B13 hint. */
  hintBase13: boolean;
  /** When enabled by the visitor, readouts are formatted in honest base 13. */
  base13: boolean;
  /** Incremented whenever the user reaches 42 (honest 6×7 or base-13 6×9). */
  answer42Count: number;
};

export const MAX_DIGITS = 10;

export function createCalculatorState(): CalcState {
  return {
    values: [],
    ops: [],
    entry: '0',
    fresh: true,
    justEvaluated: false,
    lastOp: null,
    error: false,
    tape: '',
    hintBase13: false,
    base13: false,
    answer42Count: 0,
  };
}

function precedence(op: CalcOp): number {
  return op === '×' || op === '÷' ? 2 : 1;
}

function applyOp(a: number, op: CalcOp, b: number): number {
  switch (op) {
    case '+': return a + b;
    case '−': return a - b;
    case '×': return a * b;
    case '÷': return b === 0 ? Number.NaN : a / b;
  }
}

/** Round away IEEE-754 noise (e.g. 0.1 + 0.2 → 0.3) and fit the 10-digit LCD. */
export function formatDecimal(value: number): string {
  if (!Number.isFinite(value)) return 'Err';
  // Snap values within 1e-12 of zero to exact 0 (avoid -0 and 1e-17 drift)
  if (Math.abs(value) < 1e-12) return '0';

  const abs = Math.abs(value);
  if (abs >= 1e10 || abs < 1e-6) {
    // Compact scientific notation fitting 10 characters (e.g. 1.2345E12)
    const exp = value.toExponential(4).replace('e+', 'E').replace('e', 'E');
    return exp.replace(/\.?0+E/, 'E');
  }

  // Round to 10 significant digits to eliminate binary float artifacts
  const cleaned = Number(value.toPrecision(10));
  const raw = String(cleaned);
  if (!raw.includes('e') && !raw.includes('E')) {
    const digitsOnly = raw.replace(/[^0-9]/g, '');
    if (digitsOnly.length <= MAX_DIGITS) return raw;
    // Trim fractional digits to fit MAX_DIGITS
    const [intPart] = raw.split('.');
    const intDigits = intPart.replace('-', '').length;
    const fracBudget = Math.max(0, MAX_DIGITS - intDigits);
    return String(Number(cleaned.toFixed(fracBudget)));
  }
  return cleaned.toExponential(4).replace('e+', 'E').replace('e', 'E');
}

const B13_DIGITS = '0123456789AbC';

/** Format a number honestly in base 13 (0-9, A=10, b=11, C=12).
 *  54₁₀ = 4×13 + 2 → "42". */
export function formatBase13(value: number): string {
  if (!Number.isFinite(value)) return 'Err';
  if (Math.abs(value) < 1e-10) return '0';
  const neg = value < 0;
  const abs = Math.abs(value);
  if (abs >= 13 ** 8) return formatDecimal(value);

  const intVal = Math.floor(abs + 1e-9);
  const fracVal = Math.max(0, abs - intVal);
  let intStr = '';
  let n = intVal;
  if (n === 0) {
    intStr = '0';
  } else {
    while (n > 0) {
      intStr = B13_DIGITS[n % 13] + intStr;
      n = Math.floor(n / 13);
    }
  }

  if (fracVal < 1e-7) return (neg ? '-' : '') + intStr;
  let fracStr = '';
  let f = fracVal;
  const maxFrac = Math.max(0, MAX_DIGITS - intStr.length - 1);
  for (let i = 0; i < Math.min(4, maxFrac); i += 1) {
    f *= 13;
    const d = Math.floor(f + 1e-9);
    fracStr += B13_DIGITS[Math.min(12, d)];
    f -= d;
    if (f < 1e-6) break;
  }
  fracStr = fracStr.replace(/0+$/, '');
  return (neg ? '-' : '') + (fracStr ? `${intStr}.${fracStr}` : intStr);
}

/** Collapse all pending operators with precedence >= minPrec. */
function reduceStack(values: number[], ops: CalcOp[], minPrec: number): { values: number[]; ops: CalcOp[]; error: boolean } {
  const v = [...values];
  const o = [...ops];
  while (o.length > 0 && precedence(o[o.length - 1]) >= minPrec) {
    const op = o.pop()!;
    const b = v.pop()!;
    const a = v.pop()!;
    const res = applyOp(a, op, b);
    if (!Number.isFinite(res)) {
      return { values: [], ops: [], error: true };
    }
    v.push(res);
  }
  return { values: v, ops: o, error: false };
}

function formatTape(values: number[], ops: CalcOp[], trailing?: string): string {
  const parts: string[] = [];
  for (let i = 0; i < values.length; i += 1) {
    parts.push(formatDecimal(values[i]));
    if (ops[i]) parts.push(ops[i]);
  }
  if (trailing) parts.push(trailing);
  return parts.join(' ');
}

function isSixTimesNine(values: number[], ops: CalcOp[], rhs: number): boolean {
  if (values.length !== 1 || ops.length !== 1 || ops[0] !== '×') return false;
  const a = values[0];
  return (a === 6 && rhs === 9) || (a === 9 && rhs === 6);
}

/** Clear button displays `C` when an active entry can be cleared without wiping
 *  the pending expression, and `AC` otherwise. */
export function clearButtonMode(state: CalcState): 'C' | 'AC' {
  if (state.error) return 'AC';
  if (!state.fresh && state.entry !== '0') return 'C';
  return 'AC';
}

/** What appears on the 7-segment display right now. */
export function displayText(state: CalcState): string {
  if (state.error) return 'Err';
  // While actively typing digits in decimal, show exact keystrokes (e.g. "0.0")
  if (!state.fresh && !state.base13) return state.entry;
  const numeric = Number(state.entry);
  if (!Number.isFinite(numeric)) return 'Err';
  return state.base13 ? formatBase13(numeric) : state.fresh ? formatDecimal(numeric) : state.entry;
}

export function toggleBase13(state: CalcState): CalcState {
  const nextBase13 = !state.base13;
  const numeric = Number(state.entry);
  const reached42 = nextBase13 && !state.error && Math.abs(numeric - 54) < 1e-9;
  return {
    ...state,
    base13: nextBase13,
    answer42Count: state.answer42Count + (reached42 ? 1 : 0),
  };
}

export function pressCalcKey(state: CalcState, key: CalcKey): CalcState {
  if (key === 'AC') {
    return { ...createCalculatorState(), base13: state.base13, answer42Count: state.answer42Count };
  }

  if (key === 'C') {
    if (state.error || (state.fresh && state.entry === '0')) {
      return { ...createCalculatorState(), base13: state.base13, answer42Count: state.answer42Count };
    }
    return { ...state, entry: '0', fresh: true, justEvaluated: false };
  }

  // Any other key after an error starts cleanly
  const base: CalcState = state.error
    ? { ...createCalculatorState(), base13: state.base13, answer42Count: state.answer42Count }
    : state;

  // Backspace
  if (key === 'BS') {
    if (base.fresh || base.justEvaluated) return base;
    if (base.entry.length <= 1 || (base.entry.length === 2 && base.entry.startsWith('-'))) {
      return { ...base, entry: '0', fresh: true };
    }
    return { ...base, entry: base.entry.slice(0, -1) };
  }

  // Digits 0..9
  if (key >= '0' && key <= '9') {
    if (base.justEvaluated) {
      return {
        ...base,
        values: [],
        ops: [],
        entry: key,
        fresh: false,
        justEvaluated: false,
        tape: '',
        hintBase13: false,
      };
    }
    if (base.fresh || base.entry === '0') {
      return { ...base, entry: key, fresh: false };
    }
    if (base.entry === '-0') {
      return { ...base, entry: `-${key}`, fresh: false };
    }
    const digitCount = base.entry.replace(/[^0-9]/g, '').length;
    if (digitCount >= MAX_DIGITS) return base;
    return { ...base, entry: base.entry + key, fresh: false };
  }

  // Decimal point
  if (key === '.') {
    if (base.justEvaluated) {
      return {
        ...base,
        values: [],
        ops: [],
        entry: '0.',
        fresh: false,
        justEvaluated: false,
        tape: '',
        hintBase13: false,
      };
    }
    if (base.fresh) {
      return { ...base, entry: '0.', fresh: false };
    }
    if (base.entry.includes('.')) return base;
    return { ...base, entry: `${base.entry}.`, fresh: false };
  }

  // Sign toggle ±
  if (key === '±') {
    if (base.entry === '0') return base;
    const toggled = base.entry.startsWith('-') ? base.entry.slice(1) : `-${base.entry}`;
    return { ...base, entry: toggled };
  }

  // Percentage %
  if (key === '%') {
    const current = Number(base.entry);
    if (!Number.isFinite(current)) return base;
    const lastOp = base.ops[base.ops.length - 1];
    // For additive ops (a + b% or a − b%), b% is a * b / 100 (classic pocket calculator)
    const pct =
      (lastOp === '+' || lastOp === '−') && base.values.length > 0
        ? (base.values[base.values.length - 1] * current) / 100
        : current / 100;
    return {
      ...base,
      entry: formatDecimal(pct),
      fresh: false,
      justEvaluated: false,
    };
  }

  // Binary operator (+ − × ÷)
  if (key === '+' || key === '−' || key === '×' || key === '÷') {
    // Changing pending operator if no new operand was entered yet
    if (base.fresh && base.ops.length > 0 && !base.justEvaluated) {
      // If we downgraded from ×/÷ to +/−, collapse earlier stack now
      const reduced = reduceStack(base.values, base.ops.slice(0, -1), precedence(key));
      if (reduced.error) return { ...createCalculatorState(), error: true, base13: base.base13 };
      const finalOps = [...reduced.ops, key];
      return {
        ...base,
        values: reduced.values,
        ops: finalOps,
        entry: formatDecimal(reduced.values[reduced.values.length - 1]),
        tape: formatTape(reduced.values, finalOps),
        hintBase13: false,
      };
    }

    const current = Number(base.entry);
    if (!Number.isFinite(current)) return { ...createCalculatorState(), error: true, base13: base.base13 };

    const nextValues = base.justEvaluated ? [current] : [...base.values, current];
    const existingOps = base.justEvaluated ? [] : base.ops;
    const reduced = reduceStack(nextValues, existingOps, precedence(key));
    if (reduced.error) {
      return { ...createCalculatorState(), error: true, base13: base.base13, answer42Count: base.answer42Count };
    }

    const nextOps = [...reduced.ops, key];
    const shown = reduced.values[reduced.values.length - 1];
    return {
      ...base,
      values: reduced.values,
      ops: nextOps,
      entry: formatDecimal(shown),
      fresh: true,
      justEvaluated: false,
      tape: formatTape(reduced.values, nextOps),
      hintBase13: false,
    };
  }

  // Equals =
  if (key === '=') {
    const current = Number(base.entry);
    if (!Number.isFinite(current)) {
      return { ...createCalculatorState(), error: true, base13: base.base13, answer42Count: base.answer42Count };
    }

    // Repeated equals: re-apply last operation
    if (base.ops.length === 0) {
      if (!base.lastOp) return base;
      const res = applyOp(current, base.lastOp.op, base.lastOp.rhs);
      if (!Number.isFinite(res)) {
        return { ...createCalculatorState(), error: true, base13: base.base13, answer42Count: base.answer42Count };
      }
      const formatted = formatDecimal(res);
      const is42 = (!base.base13 && formatted === '42') || (base.base13 && formatBase13(res) === '42');
      return {
        ...base,
        entry: formatted,
        fresh: true,
        justEvaluated: true,
        tape: `${formatDecimal(current)} ${base.lastOp.op} ${formatDecimal(base.lastOp.rhs)} =`,
        hintBase13: false,
        answer42Count: base.answer42Count + (is42 ? 1 : 0),
      };
    }

    const sixByNine = isSixTimesNine(base.values, base.ops, current);
    const finalOp = base.ops[base.ops.length - 1];
    const tape = `${formatTape(base.values, base.ops, formatDecimal(current))} =`;
    const reduced = reduceStack([...base.values, current], base.ops, 0);
    if (reduced.error || reduced.values.length === 0) {
      return { ...createCalculatorState(), error: true, base13: base.base13, answer42Count: base.answer42Count };
    }

    const result = reduced.values[0];
    const formatted = formatDecimal(result);
    const is42 = (!base.base13 && formatted === '42') || (base.base13 && formatBase13(result) === '42');
    return {
      ...base,
      values: [],
      ops: [],
      entry: formatted,
      fresh: true,
      justEvaluated: true,
      lastOp: { op: finalOp, rhs: current },
      tape,
      hintBase13: sixByNine,
      answer42Count: base.answer42Count + (is42 ? 1 : 0),
    };
  }

  return base;
}

/** Convenience helper for tests and expression evaluation. */
export function runKeys(keys: CalcKey[], start: CalcState = createCalculatorState()): CalcState {
  return keys.reduce((acc, k) => pressCalcKey(acc, k), start);
}
