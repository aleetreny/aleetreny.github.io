import { describe, expect, it } from 'vitest';
import {
  clearButtonMode,
  displayText,
  formatBase13,
  formatDecimal,
  pressCalcKey,
  runKeys,
  toggleBase13,
} from './engine';

describe('calculator arithmetic engine', () => {
  it('enforces operator precedence (× and ÷ before + and −)', () => {
    const a = runKeys(['2', '+', '3', '×', '4', '=']);
    expect(displayText(a)).toBe('14');

    const b = runKeys(['2', '0', '−', '1', '2', '÷', '3', '+', '5', '×', '2', '=']);
    expect(displayText(b)).toBe('26');

    const c = runKeys(['8', '÷', '2', '×', '3', '=']);
    expect(displayText(c)).toBe('12');
  });

  it('rounds floating-point display cleanly without IEEE-754 noise', () => {
    const sum = runKeys(['0', '.', '1', '+', '0', '.', '2', '=']);
    expect(displayText(sum)).toBe('0.3');

    const diff = runKeys(['0', '.', '3', '−', '0', '.', '1', '=']);
    expect(displayText(diff)).toBe('0.2');

    const third = runKeys(['1', '÷', '3', '×', '3', '=']);
    expect(displayText(third)).toBe('1');
    expect(formatDecimal(-1e-16)).toBe('-1E-16');
  });

  it('handles %, ±, repeated =, backspace, and C vs AC', () => {
    // 200 + 15% = 230
    const tax = runKeys(['2', '0', '0', '+', '1', '5', '%', '=']);
    expect(displayText(tax)).toBe('230');

    // Standalone 50% = 0.5
    const half = runKeys(['5', '0', '%']);
    expect(displayText(half)).toBe('0.5');

    // Sign toggle
    const neg = runKeys(['9', '±', '+', '4', '=']);
    expect(displayText(neg)).toBe('-5');

    // Repeated =
    const rep = runKeys(['5', '+', '2', '=', '=', '=']);
    expect(displayText(rep)).toBe('11');

    // C clears entry only; second C (now AC) clears pending expression
    let s = runKeys(['1', '0', '+', '9', '9']);
    expect(clearButtonMode(s)).toBe('C');
    s = pressCalcKey(s, 'C');
    expect(displayText(s)).toBe('0');
    expect(clearButtonMode(s)).toBe('AC');
    // Typing 5 after single C finishes 10 + 5 = 15
    const recovered = runKeys(['5', '='], s);
    expect(displayText(recovered)).toBe('15');
    // Pressing C again (AC mode) wipes pending op
    const wiped = pressCalcKey(s, 'C');
    expect(wiped.ops).toHaveLength(0);
    expect(wiped.values).toHaveLength(0);
  });

  it('handles division by zero gracefully and recovers on next digit', () => {
    const err = runKeys(['7', '÷', '0', '=']);
    expect(err.error).toBe(true);
    expect(displayText(err)).toBe('Err');

    const next = runKeys(['4', '+', '2', '='], err);
    expect(next.error).toBe(false);
    expect(displayText(next)).toBe('6');
  });

  it('keeps 6 × 9 honest in base 10 while unlocking honest 42 in base 13', () => {
    const s = runKeys(['6', '×', '9', '=']);
    expect(displayText(s)).toBe('54');
    expect(s.hintBase13).toBe(true);
    expect(s.answer42Count).toBe(0);

    const b13 = toggleBase13(s);
    expect(b13.base13).toBe(true);
    expect(displayText(b13)).toBe('42');
    expect(b13.answer42Count).toBe(1);
    expect(formatBase13(54)).toBe('42');
    expect(formatBase13(13)).toBe('10');

    // Honest 6 × 7 = 42 in base 10 also triggers answer42Count
    const honest42 = runKeys(['6', '×', '7', '=']);
    expect(displayText(honest42)).toBe('42');
    expect(honest42.answer42Count).toBe(1);
  });
  it('keeps round-off at the LCD boundary and repeats the root operation after precedence', () => {
    expect(displayText(runKeys(['1', '÷', '3', '=', '×', '3', '=']))).toBe('1');
    expect(displayText(runKeys(['2', '+', '3', '×', '4', '=', '=']))).toBe('26');
    expect(displayText(runKeys(['1', '+', '2', '=', '4', '=']))).toBe('4');
  });

  it('distinguishes a missing operand from a cleared or negative operand', () => {
    expect(displayText(runKeys(['5', '+', '9', 'C', '=']))).toBe('5');
    expect(displayText(runKeys(['5', '×', '±', '2', '=']))).toBe('-10');
    expect(displayText(runKeys(['2', '0', '0', '×', '5', '%', '=']))).toBe('10');
    expect(displayText(runKeys(['2', '0', '0', '−', '5', '%', '=']))).toBe('190');
  });

  it('keeps the full value within the physical cells in both bases', () => {
    for (const n of [-1234567890, -Number.MAX_VALUE, -Number.MIN_VALUE, 1e100, 13 ** 10, 13 ** -5]) {
      expect(formatDecimal(n).replace('.', '').length).toBeLessThanOrEqual(10);
      expect(formatBase13(n).replace('.', '').length).toBeLessThanOrEqual(10);
    }
    expect(formatBase13(13 ** 10)).toBe('1EA');
    expect(formatBase13(13 ** -5)).toBe('1E-5');
    expect(formatBase13(0.5)).toBe('0.66667');
  });

});
