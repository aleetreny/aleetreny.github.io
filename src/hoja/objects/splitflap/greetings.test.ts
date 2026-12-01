import { describe, expect, it } from 'vitest';
import { FITS, GREETINGS, nextGreeting, paddles } from './greetings';

describe('greetings board', () => {
  it('opens in Spanish', () => {
    expect(GREETINGS[0].flap).toBe('HOLA');
    expect(GREETINGS[0].language.es).toBe('ESPAÑOL');
  });

  it('only holds what fits on its paddles', () => {
    expect(GREETINGS.length).toBeGreaterThan(100);
    for (const { flap, language, native } of GREETINGS) {
      expect(paddles(flap).length, flap).toBeLessThanOrEqual(FITS.word);
      expect(paddles(language.es).length, language.es).toBeLessThanOrEqual(FITS.language);
      expect(paddles(language.en).length, language.en).toBeLessThanOrEqual(FITS.language);
      expect(native.trim(), flap).not.toBe('');
    }
  });

  it('never repeats the greeting on show', () => {
    for (let i = 0; i < 200; i++) {
      const current = i % GREETINGS.length;
      expect(nextGreeting(current)).not.toBe(current);
    }
  });
});
